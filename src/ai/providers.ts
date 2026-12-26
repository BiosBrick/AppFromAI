import type { AppSettings } from '../settings/settingsStore';
import type { Schema } from './schemaKit';
import { appSchema, type GameMode } from './appSchema';
import { chatPhone, isPhoneModel } from './phone';
import { AiError, errorFromStatus, streamPost } from './transport';

export type ChatMessage = { role: 'user' | 'assistant'; content: string };

export type ChatRequest = {
  system: string;
  messages: ChatMessage[];
  signal?: AbortSignal;
  /** Che tipo di gioco è permesso: restringe lo schema imposto ai modelli locali. */
  game?: GameMode;
  /** Schema della risposta per i modelli locali, al posto di quello dell'app completa. */
  schema?: Schema;
  maxTokens?: number;
  /** 1 al primo tentativo: dopo un fallimento conviene variare di più la risposta. */
  attempt?: number;
  /** Testo accumulato finora. */
  onText?: (text: string) => void;
};

export type ProviderConfig = Pick<
  AppSettings,
  | 'provider' | 'ollamaUrl' | 'ollamaModel' | 'openaiUrl' | 'openaiKey' | 'openaiModel'
  | 'claudeBaseUrl' | 'claudeApiKey' | 'claudeModel' | 'phoneModel'
> & Partial<Pick<AppSettings, 'ollamaChecked'>>;

/** Modelli piccoli, che girano sul computer o sul telefono: scrivono una scheda invece del codice. */
export const isLocal = (cfg: Pick<ProviderConfig, 'provider'>) => cfg.provider === 'ollama' || cfg.provider === 'phone';

const MAX_OUTPUT_TOKENS = 32_000;
const OLLAMA_CONTEXT = 32_768;
/** Ragionamento incluso. Senza un tetto un modello locale che si avvita scrive per decine di minuti. */
const OLLAMA_MAX_TOKENS = 12_000;

/** Riconosce un modello che ripete all'infinito lo stesso brano. */
export function isLooping(text: string): boolean {
  if (/\s{200}$/.test(text)) return true;
  if (text.length < 4_000) return false;
  const tail = text.slice(-160);
  let count = 0;
  for (let at = text.indexOf(tail); at !== -1 && count < 8; at = text.indexOf(tail, at + 1)) count++;
  return count >= 8;
}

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
  try {
    return await streamOllama(cfg, req, req.schema ?? appSchema(req.game ?? 'any'));
  } catch (e) {
    // Versioni vecchie di Ollama non accettano lo schema: si torna al JSON libero.
    if (e instanceof AiError && (e.status === 400 || e.status === 500) && /format|schema|grammar/i.test(e.message)) {
      return streamOllama(cfg, req, 'json');
    }
    throw e;
  }
}

async function streamOllama(cfg: ProviderConfig, req: ChatRequest, format: unknown): Promise<string> {
  const root = ollamaRoot(cfg.ollamaUrl);
  if (!/^https?:\/\//.test(root)) throw new AiError('noUrl', 'URL Ollama non valido');
  let text = '';
  let thinking = '';
  let stop = '';
  let checkedAt = 0;
  let closed = '';
  const stream = streamPost({
    url: `${root}/api/chat`,
    headers: { 'Content-Type': 'application/json' },
    signal: req.signal,
    // Il primo token può tardare molto: il modello va prima caricato in memoria.
    idleTimeoutMs: 300_000,
    body: {
      model: cfg.ollamaModel.trim(),
      stream: true,
      // Con il ragionamento attivo Ollama a volte ignora lo schema, e i modelli grandi pensano per minuti.
      think: false,
      format,
      messages: [{ role: 'system', content: req.system }, ...req.messages],
      options: { temperature: (req.attempt ?? 1) > 1 ? 0.4 : 0.2, num_ctx: OLLAMA_CONTEXT, num_predict: req.maxTokens ?? OLLAMA_MAX_TOKENS },
    },
    onLine: (line) => {
      const e = parseEvent(line);
      if (!e) return;
      if (e.error) throw new AiError('server', String(e.error));
      if (typeof e.message?.content === 'string' && e.message.content) {
        text += e.message.content;
        req.onText?.(text);
      }
      if (typeof e.message?.thinking === 'string') thinking += e.message.thinking;
      if (e.done_reason) stop = e.done_reason;
      const length = text.length + thinking.length;
      if (length - checkedAt > 250) {
        checkedAt = length;
        if (isLooping(text || thinking)) throw new AiError('truncated', 'Risposta interrotta: il modello si ripeteva');
      }
    },
  });
  try {
    await stream;
  } catch (e) {
    // Vincolato a uno schema, il modello a volte finisce ma continua con soli spazi: basta chiudere le parentesi.
    if (req.schema && /\s{200}$/.test(text)) closed = closeJson(text);
    if (!closed) throw e;
    return closed;
  }
  if (stop === 'length') throw new AiError('truncated', 'Risposta interrotta: limite di lunghezza raggiunto');
  return text;
}

/** Chiude un JSON interrotto fra un elemento e l'altro; '' se si è fermato a metà di un valore. */
export function closeJson(text: string): string {
  const open: string[] = [];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '\\') i++; else if (c === '"') quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === '{') open.push('}');
    else if (c === '[') open.push(']');
    else if (c === '}' || c === ']') open.pop();
  }
  const whole = text.trim().replace(/,$/, '') + open.reverse().join('');
  try { JSON.parse(whole); return whole; } catch { return ''; }
}

export function chat(cfg: ProviderConfig, req: ChatRequest): Promise<string> {
  if (cfg.provider === 'claude') return chatClaude(cfg, req);
  if (cfg.provider === 'openai') return chatOpenAi(cfg, req);
  if (cfg.provider === 'phone') return chatPhone(cfg.phoneModel, { ...req, schema: req.schema ?? appSchema(req.game ?? 'any') });
  return chatOllama(cfg, req);
}

/** True se vale la pena provare a generare: evita un errore di rete certo al primo avvio. */
export function isProviderReady(cfg: ProviderConfig): boolean {
  if (cfg.provider === 'claude') return Boolean(cfg.claudeApiKey.trim());
  if (cfg.provider === 'openai') {
    return Boolean(cfg.openaiKey.trim()) || !openAiChatUrl(cfg.openaiUrl).startsWith('https://api.openai.com/');
  }
  if (cfg.provider === 'phone') return isPhoneModel(cfg.phoneModel);
  if (cfg.ollamaUrl.trim() && cfg.ollamaUrl === cfg.ollamaChecked) return true;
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
