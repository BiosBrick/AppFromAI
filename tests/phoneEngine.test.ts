import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { build } from 'esbuild';
import { PHONE_MODELS } from '../src/ai/phone';
import type * as Engine from '../src/ai/phoneEngine';
import type { ChatRequest } from '../src/ai/providers';

/**
 * Il motore vero, con disco, rete e llama.rn finti. Android scrive nel file man mano;
 * iOS lo fa comparire solo alla fine e alla pausa restituisce dei dati per riprendere.
 */
let code = '';
before(async () => {
  const bundle = await build({
    stdin: { contents: "export * from './src/ai/phoneEngine'; export { chatPhone } from './src/ai/phone';", resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'cjs', platform: 'node', define: { __DEV__: 'false' },
    external: ['react-native', 'expo-file-system/legacy', 'llama.rn', '@react-native-async-storage/async-storage'],
  });
  code = bundle.outputFiles[0].text;
});
const m = PHONE_MODELS.e2b;
const DIR = 'file:///doc/models/';
const [FILE, PART] = [DIR + m.file, `${DIR}${m.file}.part`];
const tick = () => new Promise((r) => setTimeout(r, 1));

function world(os: 'android' | 'ios') {
  const w = {
    disk: new Map<string, number | string>(), free: 50e9, probe: 206, status: 200, stopAt: Infinity, drop: false, starts: [] as (string | undefined)[],
    loads: 0, releases: 0, alive: 0, most: 0, loadMs: 1, reply: async (_stop: () => boolean) => '{"a":1}',
  };
  const size = (u: string) => { const v = w.disk.get(u); return typeof v === 'string' ? v.length : v ?? 0; };
  const fs = {
    documentDirectory: 'file:///doc/',
    getInfoAsync: async (u: string) => (w.disk.has(u) ? { exists: true, size: size(u) } : { exists: false }),
    makeDirectoryAsync: async () => undefined, getFreeDiskStorageAsync: async () => w.free,
    deleteAsync: async (u: string) => { w.disk.delete(u); },
    moveAsync: async ({ from, to }: { from: string; to: string }) => { w.disk.set(to, w.disk.get(from)!); w.disk.delete(from); },
    readAsStringAsync: async (u: string) => { if (!w.disk.has(u)) throw new Error('no file'); return String(w.disk.get(u)); },
    writeAsStringAsync: async (u: string, t: string) => { w.disk.set(u, t); },
    createDownloadResumable: (_url: string, to: string, _o: unknown, on: (p: { totalBytesWritten: number }) => void, resume?: string) => {
      let stopped = false; let bytes = Number(resume ?? 0);
      const go = async () => {
        w.starts.push(resume);
        if (w.status >= 400) { w.disk.set(to, bytes + 20); return { status: w.status }; }
        while (bytes < m.bytes) {
          await tick();
          if (stopped) return undefined;
          bytes = Math.min(m.bytes, bytes + m.bytes / 4);
          if (os === 'android') w.disk.set(to, bytes);
          on({ totalBytesWritten: bytes });
          if (w.drop && bytes >= m.bytes / 2) throw new Error('connection reset');
          if (bytes >= w.stopAt) await new Promise((r) => setTimeout(r, 20));
        }
        w.disk.set(to, m.bytes);
        return { status: resume ? 206 : 200 };
      };
      return { downloadAsync: go, resumeAsync: go, pauseAsync: async () => { stopped = true; return { resumeData: String(bytes) }; } };
    },
  };
  const llama = {
    getBackendDevicesInfo: async () => [],
    initLlama: async () => {
      w.loads++; w.most = Math.max(w.most, ++w.alive);
      await new Promise((r) => setTimeout(r, w.loadMs));
      let stop = false;
      return {
        gpu: false,
        completion: async (_p: unknown, on: (d: { token: string }) => void) => { stop = false; const text = await w.reply(() => stop); on({ token: text }); return { text, stopped_limit: 0, context_full: false }; },
        stopCompletion: async () => { stop = true; },
        release: async () => { await tick(); w.alive--; w.releases++; },
      };
    },
  };
  const mods: Record<string, unknown> = { 'react-native': { Platform: { OS: os }, TurboModuleRegistry: { get: () => ({}) } }, 'expo-file-system/legacy': fs, 'llama.rn': llama, '@react-native-async-storage/async-storage': { default: {} } };
  const module = { exports: {} as typeof Engine & { chatPhone: (id: string, r: ChatRequest) => Promise<string> } };
  new Function('module', 'exports', 'require', 'fetch', code)(module, module.exports, (n: string) => mods[n], async () => ({ status: w.probe }));
  return { w, e: module.exports };
}
const codeOf = (p: Promise<unknown>) => p.then((v) => v, (e) => e.code);
const run = (e: typeof Engine) => codeOf(e.downloadPhoneModel('e2b', () => undefined).done);

for (const os of ['android', 'ios'] as const) {
  test(`${os}: scarica, mette in pausa e riprende da dov'era`, async () => {
    const { w, e } = world(os);
    w.stopAt = m.bytes / 2;
    const job = e.downloadPhoneModel('e2b', () => undefined);
    await new Promise((r) => setTimeout(r, 15));
    await job.pause();
    assert.equal(await job.done, 'paused');
    const half = await e.phoneFile('e2b');
    assert.equal(half.state, 'part');
    assert.ok(half.bytes >= m.bytes / 4);
    w.stopAt = Infinity;
    assert.equal(await run(e), 'ready');
    assert.equal(w.starts[1], String(half.bytes));
    assert.deepEqual([...w.disk], [[FILE, m.bytes]]);
  });
}

test('un errore passeggero del server non cancella ciò che è già arrivato', async () => {
  const { w, e } = world('android');
  w.disk.set(PART, 1e9);
  w.probe = 503;
  assert.equal(await run(e), 'phoneDownload');
  assert.equal(w.disk.get(PART), 1e9);
});

test('rete caduta su Android: il pezzo resta e si riprende', async () => {
  const { w, e } = world('android');
  w.drop = true;
  assert.equal(await run(e), 'phoneDownload');
  assert.equal((await e.phoneFile('e2b')).state, 'part');
  w.drop = false;
  assert.equal(await run(e), 'ready');
});

test('file già completo, spazio che manca, pagina di errore al posto del modello', async () => {
  const done = world('android');
  done.w.disk.set(PART, m.bytes);
  assert.equal(await run(done.e), 'ready');
  assert.equal(done.w.starts.length, 0);
  const full = world('android');
  full.w.free = 1e9;
  assert.equal(await run(full.e), 'phoneSpace');
  const wrong = world('android');
  wrong.w.status = 404;
  assert.equal(await run(wrong.e), 'phoneDownload');
  assert.equal(wrong.w.disk.size, 0);
});

const ask = (e: ReturnType<typeof world>['e'], signal?: AbortSignal) => e.chatPhone('e2b', { system: 's', messages: [], signal });

test('annullare durante il caricamento risponde subito e non rompe la richiesta dopo', async () => {
  const { w, e } = world('android');
  w.disk.set(FILE, m.bytes);
  w.loadMs = 80;
  const ctrl = new AbortController();
  const first = codeOf(ask(e, ctrl.signal));
  await new Promise((r) => setTimeout(r, 10));
  const at = Date.now();
  ctrl.abort();
  assert.equal(await first, 'cancelled');
  assert.ok(Date.now() - at < 40);
  assert.equal(await ask(e), '{"a":1}');
  assert.equal(w.loads, 1);
  await e.deletePhoneModel('e2b');
});

test('eliminare un modello lo toglie anche dalla memoria, pure se si stava caricando', async () => {
  const { w, e } = world('android');
  w.disk.set(FILE, m.bytes);
  w.loadMs = 30;
  const ctrl = new AbortController();
  const first = codeOf(ask(e, ctrl.signal));
  await new Promise((r) => setTimeout(r, 5));
  ctrl.abort();
  await e.deletePhoneModel('e2b');
  await first;
  assert.equal(w.alive, 0);
  assert.equal(w.most, 1);
  assert.equal(w.disk.size, 0);
  assert.equal(await codeOf(ask(e)), 'phoneModel');
});

