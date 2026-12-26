export type AiErrorCode =
  | 'noKey' | 'noUrl' | 'auth' | 'credit' | 'rate' | 'model' | 'server' | 'request'
  | 'network' | 'timeout' | 'cancelled' | 'refusal' | 'truncated' | 'empty' | 'invalid'
  | 'phoneEngine' | 'phoneModel' | 'phoneMemory' | 'phoneSpace' | 'phoneFile' | 'phoneDownload';

export class AiError extends Error {
  constructor(public code: AiErrorCode, detail: string, public status?: number) {
    super(detail);
    this.name = 'AiError';
  }
}

export type StreamOptions = {
  url: string;
  headers: Record<string, string>;
  body: unknown;
  /** Riceve ogni riga completa del flusso (SSE o NDJSON). */
  onLine: (line: string) => void;
  signal?: AbortSignal;
  /** Silenzio massimo tollerato: conta l'inattività, non la durata totale. */
  idleTimeoutMs?: number;
};

export function errorFromStatus(status: number, body: string): AiError {
  const detail = `HTTP ${status}: ${body.slice(0, 400)}`;
  if (/credit balance|billing|insufficient_quota/i.test(body)) return new AiError('credit', detail, status);
  if (status === 401 || status === 403) return new AiError('auth', detail, status);
  if (status === 404) return new AiError('model', detail, status);
  if (status === 429) return new AiError('rate', detail, status);
  if (status >= 500) return new AiError('server', detail, status);
  return new AiError('request', detail, status);
}

/**
 * POST con lettura progressiva. Usa XMLHttpRequest perché in React Native
 * è l'unica API standard che espone il testo mentre arriva.
 */
export function streamPost(opts: StreamOptions): Promise<void> {
  const { url, headers, body, onLine, signal, idleTimeoutMs = 180_000 } = opts;
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new AiError('cancelled', 'Annullato'));
      return;
    }
    const xhr = new XMLHttpRequest();
    let consumed = 0;
    let buffer = '';
    let done = false;
    let idle: ReturnType<typeof setTimeout> | undefined;

    const finish = (error?: unknown) => {
      if (done) return;
      done = true;
      if (idle) clearTimeout(idle);
      signal?.removeEventListener('abort', onAbort);
      if (error) {
        xhr.abort();
        reject(error);
      } else resolve();
    };
    const onAbort = () => finish(new AiError('cancelled', 'Annullato'));
    const touch = () => {
      if (idle) clearTimeout(idle);
      idle = setTimeout(() => finish(new AiError('timeout', `Nessuna risposta per ${idleTimeoutMs} ms`)), idleTimeoutMs);
    };
    const drain = (last: boolean) => {
      if (done || xhr.status < 200 || xhr.status >= 300) return;
      const text = xhr.responseText ?? '';
      if (text.length > consumed) {
        buffer += text.slice(consumed);
        consumed = text.length;
      }
      const lines = buffer.split('\n');
      buffer = last ? '' : lines.pop() ?? '';
      try {
        for (const line of lines) if (line.trim()) onLine(line.trim());
      } catch (e) {
        finish(e);
      }
    };

    xhr.open('POST', url);
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.onprogress = () => { touch(); drain(false); };
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        finish(errorFromStatus(xhr.status, xhr.responseText ?? ''));
        return;
      }
      drain(true);
      finish();
    };
    xhr.onerror = () => finish(new AiError('network', `Connessione non riuscita a ${url}`));
    signal?.addEventListener('abort', onAbort);
    touch();
    xhr.send(JSON.stringify(body));
  });
}
