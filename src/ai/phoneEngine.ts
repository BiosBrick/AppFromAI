import { Platform, TurboModuleRegistry } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { AiError } from './transport';
import { closeJson, isLooping } from './providers';
import { PHONE_CONTEXT, PHONE_MODELS, setPhoneEngine, type PhoneEngine, type PhoneModel, type PhoneModelId } from './phone';

/** La parte di llama.rn che usiamo. */
type Context = {
  gpu: boolean;
  completion(params: Record<string, unknown>, onToken: (data: { token?: string }) => void): Promise<{ text: string; stopped_limit: number | boolean; context_full: boolean; timings?: { prompt_n: number; prompt_per_second: number; predicted_n: number; predicted_per_second: number } }>;
  stopCompletion(): Promise<void>;
  release(): Promise<void>;
};
type Llama = { initLlama(params: Record<string, unknown>): Promise<Context>; getBackendDevicesInfo(): Promise<unknown[]> };

/** In Expo Go la libreria nativa non c'è: l'app deve partire lo stesso. */
function loadLlama(): Llama | undefined {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('llama.rn') as Llama;
  } catch {
    return undefined;
  }
}

let supported: Promise<boolean> | undefined;
export function phoneSupported(): Promise<boolean> {
  supported ??= (async () => {
    return Boolean(TurboModuleRegistry.get('RNLlama') && loadLlama());
  })().catch(() => false);
  return supported;
}

// ── File dei modelli ─────────────────────────────────────────────────────────

const FOLDER = `${FileSystem.documentDirectory}models/`;
const pathOf = (m: PhoneModel) => `${FOLDER}${m.file}`;
/** Finché non è completo il file ha un altro nome: uno scaricamento a metà non passa mai per buono. */
const partOf = (m: PhoneModel) => `${pathOf(m)}.part`;
const resumeOf = (m: PhoneModel) => `${pathOf(m)}.json`;

const sizeOf = async (uri: string) => {
  const info = await FileSystem.getInfoAsync(uri);
  return info.exists ? info.size : 0;
};

export type PhoneFile = { state: 'none' | 'part' | 'ready'; bytes: number };

type Saved = { bytes: number; resumeData: string };
const readSaved = async (m: PhoneModel): Promise<Saved | undefined> => {
  try { return JSON.parse(await FileSystem.readAsStringAsync(resumeOf(m))) as Saved; } catch { return undefined; }
};

/** Android scrive via via nel file; iOS lo consegna solo alla fine, quindi lì conta quanto annotato alla pausa. */
const partial = async (m: PhoneModel): Promise<Saved | undefined> => {
  const bytes = await sizeOf(partOf(m));
  if (Platform.OS === 'android') return bytes > 0 ? { bytes, resumeData: String(bytes) } : undefined;
  return bytes > 0 ? { bytes, resumeData: '' } : readSaved(m);
};

export async function phoneFile(id: PhoneModelId): Promise<PhoneFile> {
  const m = PHONE_MODELS[id];
  if ((await sizeOf(pathOf(m))) === m.bytes) return { state: 'ready', bytes: m.bytes };
  const had = await partial(m);
  return had ? { state: 'part', bytes: had.bytes } : { state: 'none', bytes: 0 };
}

const removeFiles = (m: PhoneModel, uris = [pathOf(m), partOf(m), resumeOf(m)]) => Promise.all(uris.map((uri) => FileSystem.deleteAsync(uri, { idempotent: true })));
const SPARE = 500_000_000;

export type PhoneDownload = { done: Promise<'ready' | 'paused'>; pause: () => Promise<void> };

/** Scarica il modello, riprendendo da dov'era rimasto. */
export function downloadPhoneModel(id: PhoneModelId, onProgress: (bytes: number) => void): PhoneDownload {
  const m = PHONE_MODELS[id];
  let task: FileSystem.DownloadResumable | undefined;
  let paused = false;
  let written = 0;
  const finish = async (): Promise<'ready'> => {
    await FileSystem.moveAsync({ from: partOf(m), to: pathOf(m) });
    await removeFiles(m, [resumeOf(m)]);
    return 'ready';
  };
  const get = async (): Promise<'ready' | 'paused'> => {
    await FileSystem.makeDirectoryAsync(FOLDER, { intermediates: true });
    let had = await partial(m);
    if (had && (await sizeOf(partOf(m))) === m.bytes) return finish();
    // Un pezzo più grande del previsto, o senza dati per riprendere, non serve.
    if (had && (had.bytes >= m.bytes || !had.resumeData)) { await removeFiles(m, [partOf(m), resumeOf(m)]); had = undefined; }
    written = had?.bytes ?? 0;
    if ((await FileSystem.getFreeDiskStorageAsync()) < m.bytes - written + SPARE) throw new AiError('phoneSpace', 'Spazio insufficiente');
    if (had) {
      // Android accoda al file qualunque risposta, anche una pagina di errore: prima si chiede un solo byte.
      const probe = await fetch(m.url, { headers: { Range: `bytes=${had.bytes}-${had.bytes}` } });
      if (probe.status !== 206) throw new AiError('phoneDownload', `HTTP ${probe.status}`, probe.status);
    }
    if (paused) return 'paused';
    task = FileSystem.createDownloadResumable(m.url, partOf(m), {}, (p) => { written = p.totalBytesWritten; onProgress(written); }, had?.resumeData);
    const result = await (had ? task.resumeAsync() : task.downloadAsync());
    if ((await sizeOf(partOf(m))) === m.bytes) return finish();
    if (paused || !result) return 'paused';
    // Qui il contenuto è di certo sbagliato: pagina di errore o file diverso.
    await removeFiles(m, [partOf(m), resumeOf(m)]);
    throw result.status >= 400 ? new AiError('phoneDownload', `HTTP ${result.status}`, result.status) : new AiError('phoneFile', 'File di dimensione diversa');
  };
  const done = get().catch(async (e) => {
    if (e instanceof AiError) throw e;
    const free = await FileSystem.getFreeDiskStorageAsync().catch(() => Infinity);
    throw new AiError(free < SPARE ? 'phoneSpace' : 'phoneDownload', String((e as Error)?.message ?? e));
  });
  return {
    done,
    pause: async () => {
      paused = true;
      const state = await task?.pauseAsync();
      if (state?.resumeData && Platform.OS !== 'android') await FileSystem.writeAsStringAsync(resumeOf(m), JSON.stringify({ bytes: written, resumeData: state.resumeData } satisfies Saved));
    },
  };
}

/** Caricare, scrivere, liberare ed eliminare non si accavallano mai: in memoria c'è un modello solo. */
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(job: () => Promise<T>): Promise<T> {
  const next = queue.catch(() => undefined).then(job);
  queue = next;
  return next;
}

export const deletePhoneModel = (id: PhoneModelId): Promise<void> =>
  serial(async () => {
    if (loaded?.id === id) await unload();
    await removeFiles(PHONE_MODELS[id]);
  });

// ── Motore ───────────────────────────────────────────────────────────────────

const IDLE_MS = 5 * 60_000;
let loaded: { id: PhoneModelId; context: Context } | undefined;
let idle: ReturnType<typeof setTimeout> | undefined;

async function unload(): Promise<void> {
  clearTimeout(idle);
  const old = loaded;
  loaded = undefined;
  await old?.context.release().catch(() => undefined);
}

async function contextFor(model: PhoneModel): Promise<Context> {
  if (loaded?.id === model.id) return loaded.context;
  await unload();
  const llama = (await phoneSupported()) ? loadLlama() : undefined;
  if (!llama) throw new AiError('phoneEngine', 'Motore non presente in questa app');
  if ((await phoneFile(model.id)).state !== 'ready') throw new AiError('phoneModel', `${model.name} non è scaricato`);
  try {
    // mmap: il file resta su disco e il sistema carica le parti che servono. n_parallel 1: una sola conversazione.
    const context = await llama.initLlama({ model: pathOf(model), n_ctx: PHONE_CONTEXT, n_batch: 512, n_parallel: 1, n_gpu_layers: 99, use_mmap: true, use_mlock: false });
    loaded = { id: model.id, context };
    return context;
  } catch (e) {
    throw new AiError('phoneMemory', String((e as Error)?.message ?? e));
  }
}

const run: PhoneEngine = (model, req) => serial(async () => {
  clearTimeout(idle);
  const context = await contextFor(model);
  let text = '';
  let checkedAt = 0;
  let stuck = false;
  const stop = () => { void context.stopCompletion(); };
  req.signal?.addEventListener('abort', stop);
  try {
    if (req.signal?.aborted) throw new AiError('cancelled', 'Annullato');
    const result = await context.completion(
      {
        messages: [{ role: 'system', content: req.system }, ...req.messages],
        jinja: true,
        enable_thinking: false,
        response_format: req.schema ? { type: 'json_schema', json_schema: { strict: true, schema: req.schema } } : { type: 'json_object' },
        n_predict: req.maxTokens,
        temperature: (req.attempt ?? 1) > 1 ? 0.4 : 0.2,
      },
      ({ token }) => {
        // Un annullamento arrivato mentre la scrittura stava partendo va ripetuto.
        if (req.signal?.aborted) return stop();
        if (!token) return;
        text += token;
        req.onText?.(text);
        if (text.length - checkedAt < 250) return;
        checkedAt = text.length;
        if (isLooping(text)) { stuck = true; stop(); }
      },
    );
    if (__DEV__ && result.timings) console.info('[phone]', model.id, 'gpu', context.gpu, JSON.stringify(result.timings));
    const full = result.text || text;
    if (stuck) {
      const closed = /\s{200}$/.test(full) ? closeJson(full) : '';
      return closed ? { text: closed, stop: 'end' } : { text: full, stop: 'length' };
    }
    return { text: full, stop: result.stopped_limit || result.context_full ? 'length' : 'end' };
  } catch (e) {
    if (e instanceof AiError) throw e;
    throw new AiError('server', String((e as Error)?.message ?? e));
  } finally {
    req.signal?.removeEventListener('abort', stop);
    // Qualche gigabyte di memoria non va tenuto occupato mentre si usano le app create.
    idle = setTimeout(() => { void serial(unload); }, IDLE_MS);
  }
});

setPhoneEngine(run);
