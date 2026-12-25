import type { AppSettings } from '../settings/settingsStore';
import { AiError, errorFromStatus, streamPost } from './transport';

export type ChatMessage = { role: 'user' | 'assistant'; content: string };

export type ChatRequest = {
  system: string;
  messages: ChatMessage[];
  signal?: AbortSignal;
  /** Testo accumulato finora. */
  onText?: (text: string) => void;
};

export type ProviderConfig = Pick<
  AppSettings,
  | 'provider' | 'ollamaUrl' | 'ollamaModel' | 'openaiUrl' | 'openaiKey' | 'openaiModel'
  | 'claudeBaseUrl' | 'claudeApiKey' | 'claudeModel'
>;

const MAX_OUTPUT_TOKENS = 32_000;
const OLLAMA_CONTEXT = 16_384;

const trimUrl = (url: string) => url.trim().replace(/\/+$/, '');

export function ollamaRoot(url: string): string {
  return trimUrl(url).replace(/\/api$/, '');
}

export function openAiChatUrl(url: string): string {
  const base = trimUrl(url) || 'https://api.openai.com/v1';
  return /\/chat\/completions$/.test(base) ? base : `${base}/chat/completions`;
}

export function claudeRoot(url: string): string {
  const base = trimUrl(url) || 'https://api.anthropic.com/v1';
  return /\/v1$/.test(base) ? base : `${base}/v1`;
}

/** I modelli che accettano `output_config.effort`; gli altri rispondono 400. */
function supportsEffort(model: string): boolean {
  return /^claude-(opus|sonnet|haiku|fable)-5(-\d+)?$|^claude-(opus|sonnet)-4-[6-8]$/.test(model);
}

function supportsDefaultFallback(model: string): boolean {
  return /^claude-(opus-5(-[56])?|sonnet-5-[56]|fable-5-[12])$/.test(model);
}

function parseEvent(line: string): Record<string, any> | null {
  const raw = line.startsWith('data:') ? line.slice(5).trim() : line;
  if (!raw.startsWith('{')) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function chatClaude(cfg: ProviderConfig, req: ChatRequest): Promise<string> {
  const key = cfg.claudeApiKey.trim();
  if (!key) throw new AiError('noKey', 'API key Claude mancante');
  const root = claudeRoot(cfg.claudeBaseUrl);
  const model = cfg.claudeModel.trim();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-api-key': key,
    'anthropic-version': '2023-06-01',
  };
  const useFallback = root.startsWith('https://api.anthropic.com/') && supportsDefaultFallback(model);
  if (useFallback) headers['anthropic-beta'] = 'server-side-fallback-2026-07-01';

  let text = '';
  let stop = '';
  await streamPost({
    url: `${root}/messages`,
    headers,
    signal: req.signal,
    body: {
      model,
      max_tokens: MAX_OUTPUT_TOKENS,
      stream: true,
      // Le istruzioni sono identiche a ogni richiesta: in cache costano una frazione.
      system: [{ type: 'text', text: req.system, cache_control: { type: 'ephemeral' } }],
      messages: req.messages,
      ...(supportsEffort(model) ? { output_config: { effort: 'medium' } } : {}),
      ...(useFallback ? { fallbacks: 'default' } : {}),
    },
    onLine: (line) => {
      const e = parseEvent(line);
      if (!e) return;
      if (e.type === 'error') throw new AiError('server', String(e.error?.message ?? 'Errore del provider'));
      if (e.type === 'content_block_delta' && e.delta?.type === 'text_delta') {
        text += e.delta.text;
        req.onText?.(text);
      }
      if (e.type === 'message_delta' && e.delta?.stop_reason) stop = e.delta.stop_reason;
    },
  });
  if (stop === 'refusal') throw new AiError('refusal', 'Il modello ha rifiutato la richiesta');
  if (stop === 'max_tokens') throw new AiError('truncated', 'Risposta interrotta: limite di lunghezza raggiunto');
  return text;
}

async function chatOpenAi(cfg: ProviderConfig, req: ChatRequest): Promise<string> {
  const url = openAiChatUrl(cfg.openaiUrl);
  const key = cfg.openaiKey.trim();
  if (!key && url.startsWith('https://api.openai.com/')) throw new AiError('noKey', 'API key OpenAI mancante');
  let text = '';
  let stop = '';
  await streamPost({
    url,
    headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
    signal: req.signal,
    body: {
      model: cfg.openaiModel.trim(),
      stream: true,
      messages: [{ role: 'system', content: req.system }, ...req.messages],
    },
    onLine: (line) => {
      const e = parseEvent(line);
      if (!e) return;
      if (e.error) throw new AiError('server', String(e.error.message ?? e.error));
      const choice = e.choices?.[0];
      // Alcuni server compatibili ignorano `stream` e rispondono in un colpo solo.
      const piece = choice?.delta?.content ?? choice?.message?.content;
      if (typeof piece === 'string' && piece) {
        text += piece;
        req.onText?.(text);
      }
      if (choice?.finish_reason) stop = choice.finish_reason;
    },
  });
  if (stop === 'length') throw new AiError('truncated', 'Risposta interrotta: limite di lunghezza raggiunto');
  if (stop === 'content_filter') throw new AiError('refusal', 'Il modello ha rifiutato la richiesta');
  return text;
}

async function chatOllama(cfg: ProviderConfig, req: ChatRequest): Promise<string> {
  const root = ollamaRoot(cfg.ollamaUrl);
  if (!/^https?:\/\//.test(root)) throw new AiError('noUrl', 'URL Ollama non valido');
  let text = '';
  let stop = '';
  await streamPost({
    url: `${root}/api/chat`,
    headers: { 'Content-Type': 'application/json' },
    signal: req.signal,
    // Il primo token può tardare molto: il modello va prima caricato in memoria.
    idleTimeoutMs: 300_000,
    body: {
      model: cfg.ollamaModel.trim(),
      stream: true,
      format: 'json',
      messages: [{ role: 'system', content: req.system }, ...req.messages],
      options: { temperature: 0.2, num_ctx: OLLAMA_CONTEXT, num_predict: -1 },
    },
    onLine: (line) => {
      const e = parseEvent(line);
      if (!e) return;
      if (e.error) throw new AiError('server', String(e.error));
      if (typeof e.message?.content === 'string' && e.message.content) {
        text += e.message.content;
        req.onText?.(text);
      }
      if (e.done_reason) stop = e.done_reason;
    },
  });
  if (stop === 'length') throw new AiError('truncated', 'Risposta interrotta: contesto del modello esaurito');
  return text;
}

export function chat(cfg: ProviderConfig, req: ChatRequest): Promise<string> {
  if (cfg.provider === 'claude') return chatClaude(cfg, req);
  if (cfg.provider === 'openai') return chatOpenAi(cfg, req);
  return chatOllama(cfg, req);
}

/** True se vale la pena provare a generare: evita un errore di rete certo al primo avvio. */
export function isProviderReady(cfg: ProviderConfig): boolean {
  if (cfg.provider === 'claude') return Boolean(cfg.claudeApiKey.trim());
  if (cfg.provider === 'openai') {
    return Boolean(cfg.openaiKey.trim()) || !openAiChatUrl(cfg.openaiUrl).startsWith('https://api.openai.com/');
  }
  return Boolean(cfg.ollamaUrl.trim()) && !/\/\/(localhost|127\.0\.0\.1)/.test(cfg.ollamaUrl);
}

/** Verifica credenziali e indirizzo elencando i modelli disponibili (richiesta gratuita). */
export async function listProviderModels(cfg: ProviderConfig): Promise<string[]> {
  let url: string;
  const headers: Record<string, string> = {};
  if (cfg.provider === 'claude') {
    if (!cfg.claudeApiKey.trim()) throw new AiError('noKey', 'API key Claude mancante');
    url = `${claudeRoot(cfg.claudeBaseUrl)}/models?limit=100`;
    headers['x-api-key'] = cfg.claudeApiKey.trim();
    headers['anthropic-version'] = '2023-06-01';
  } else if (cfg.provider === 'openai') {
    url = openAiChatUrl(cfg.openaiUrl).replace(/\/chat\/completions$/, '/models');
    if (cfg.openaiKey.trim()) headers.Authorization = `Bearer ${cfg.openaiKey.trim()}`;
  } else {
    const root = ollamaRoot(cfg.ollamaUrl);
    if (!/^https?:\/\//.test(root)) throw new AiError('noUrl', 'URL Ollama non valido');
    url = `${root}/api/tags`;
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12_000);
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal });
    const body = await res.text();
    if (!res.ok) throw errorFromStatus(res.status, body);
    const data = JSON.parse(body) as { models?: { name?: string }[]; data?: { id?: string }[] };
    return [...(data.models ?? []).map((m) => m.name), ...(data.data ?? []).map((m) => m.id)].filter(
      (x): x is string => typeof x === 'string'
    );
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (ctrl.signal.aborted) throw new AiError('timeout', `Nessuna risposta da ${url}`);
    throw new AiError(e instanceof SyntaxError ? 'request' : 'network', (e as Error).message);
  } finally {
    clearTimeout(timer);
  }
}
