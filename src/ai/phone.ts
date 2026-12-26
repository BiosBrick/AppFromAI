import type { ChatRequest } from './providers';
import { AiError } from './transport';

/**
 * Modelli che girano sul telefono. Qui solo dati e contratto: il motore nativo sta in `phoneEngine.ts`
 * e si registra all'avvio, così questo file resta usabile nei test.
 */
export type PhoneModelId = 'e2b' | 'e4b';

export type PhoneModel = { id: PhoneModelId; name: string; file: string; url: string; bytes: number; ramGb: number };

/** Revisione fissata: il file è sempre quello provato, anche se il repository cambia. */
const hub = (repo: string, revision: string, file: string) => `https://huggingface.co/ggml-org/${repo}/resolve/${revision}/${file}`;

export const PHONE_MODELS: Record<PhoneModelId, PhoneModel> = {
  e2b: {
    id: 'e2b', name: 'Gemma 4 E2B', file: 'gemma-4-E2B-it-Q4_0.gguf', bytes: 2_841_481_184, ramGb: 6,
    url: hub('gemma-4-E2B-it-GGUF', '2a8538c2e2d4687953a86c422c7c623cfd022880', 'gemma-4-E2B-it-Q4_0.gguf'),
  },
  e4b: {
    id: 'e4b', name: 'Gemma 4 E4B', file: 'gemma-4-E4B-it-Q4_0.gguf', bytes: 4_590_807_392, ramGb: 8,
    url: hub('gemma-4-E4B-it-GGUF', '8903cb408c7df39cde2ed15fac397e6d7be92951', 'gemma-4-E4B-it-Q4_0.gguf'),
  },
};

export const isPhoneModel = (id: unknown): id is PhoneModelId => id === 'e2b' || id === 'e4b';

export type PhoneReply = { text: string; stop: 'end' | 'length' };
export type PhoneEngine = (model: PhoneModel, req: ChatRequest & { maxTokens: number }) => Promise<PhoneReply>;

let engine: PhoneEngine | undefined;
export function setPhoneEngine(next: PhoneEngine | undefined): void { engine = next; }

/** Istruzioni, scheda ed eventuale correzione: con meno, la correzione non ci starebbe. */
export const PHONE_CONTEXT = 16_384;
const PHONE_MAX_TOKENS = 6_000;

/** Il telefono ha un solo modello in memoria: le richieste si mettono in fila. */
let last: Promise<unknown> = Promise.resolve();

export function chatPhone(id: string, req: ChatRequest): Promise<string> {
  const turn = last.catch(() => undefined).then(async () => {
    if (req.signal?.aborted) throw new AiError('cancelled', 'Annullato');
    if (!isPhoneModel(id)) throw new AiError('phoneModel', 'Nessun modello scelto');
    if (!engine) throw new AiError('phoneEngine', 'Motore non presente in questa app');
    const reply = await engine(PHONE_MODELS[id], { ...req, maxTokens: Math.min(req.maxTokens ?? PHONE_MAX_TOKENS, PHONE_MAX_TOKENS) });
    if (req.signal?.aborted) throw new AiError('cancelled', 'Annullato');
    if (reply.stop === 'length') throw new AiError('truncated', 'Risposta interrotta: limite di lunghezza raggiunto');
    return reply.text;
  });
  last = turn;
  // Chi annulla non aspetta: caricamento o scrittura finiscono di chiudersi da soli, e la fila li attende.
  return new Promise((resolve, reject) => {
    const cancel = () => reject(new AiError('cancelled', 'Annullato'));
    if (req.signal?.aborted) cancel();
    req.signal?.addEventListener('abort', cancel);
    turn.then(resolve, reject).finally(() => req.signal?.removeEventListener('abort', cancel));
  });
}
