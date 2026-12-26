import { appSchema, gameModeOf } from '../src/ai/appSchema';
import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, test } from 'node:test';
import { generateModule, type GenerationProgress } from '../src/ai/aiClient';
import { parseModelJson, readBlueprint } from '../src/ai/parseResponse';
import { closeJson, isLooping, listProviderModels, type ProviderConfig } from '../src/ai/providers';
import { FakeXhr } from './fakeXhr';

console.log = () => {};
(globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest = FakeXhr;

const app = (body: string) =>
  JSON.stringify({
    manifest: { id: 'demo', name: 'Demo', version: '1.0.0', runtime: 'javascript', icon: 'star', color: '#112233', permissions: [], entry: 'logic.js', ui: 'ui.json' },
    ui: { type: 'screen', title: 'Demo', components: [{ type: 'button', id: 'b', text: 'Vai “ora”', action: 'go' }] },
    code: `module.exports = { actions: { async go(api, input, state) { ${body} } } };`,
  });
const GOOD = app(`return { ok: 'è fatta' };`);
const BROKEN = app('return { n: state.items.length };');

type Req = { url: string; headers: http.IncomingHttpHeaders; body: any };
let server: http.Server;
let base = '';
let requests: Req[] = [];
let replies: { status?: number; text?: string; stop?: string; hang?: boolean }[] = [];

before(async () => {
  server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => (raw += d));
    req.on('end', async () => {
      const url = req.url ?? '';
      if (req.method === 'GET') {
        res.end(JSON.stringify(url === '/api/tags' ? { models: [{ name: 'gemma:4b' }] } : { data: [{ id: 'm1' }] }));
        return;
      }
      requests.push({ url, headers: req.headers, body: JSON.parse(raw) });
      const reply = replies.shift() ?? { text: GOOD };
      if (reply.status) {
        res.writeHead(reply.status).end(reply.text ?? '{}');
        return;
      }
      if (reply.hang) { res.writeHead(200); res.flushHeaders(); return; }
      res.writeHead(200);
      const text = reply.text ?? '';
      // Tagli a metà parola e a metà riga, come succede in rete.
      const lines: string[] = [];
      for (let i = 0; i < text.length; i += 37) {
        const piece = text.slice(i, i + 37);
        if (url === '/api/chat') lines.push(JSON.stringify({ message: { content: piece } }) + '\n');
        else if (url.endsWith('/messages')) lines.push(`event: content_block_delta\ndata: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: piece } })}\n\n`);
        else lines.push(`data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`);
      }
      if (url === '/api/chat') lines.push(JSON.stringify({ done: true, done_reason: reply.stop ?? 'stop' }));
      else if (url.endsWith('/messages')) lines.push(`data: ${JSON.stringify({ type: 'message_delta', delta: { stop_reason: reply.stop ?? 'end_turn' } })}\n\n`);
      else lines.push(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: reply.stop ?? 'stop' }] })}\n\ndata: [DONE]\n\n`);
      const all = Buffer.from(lines.join(''));
      const half = Math.floor(all.length / 2) + 1;
      res.write(all.subarray(0, half));
      await new Promise((r) => setTimeout(r, 15));
      res.end(all.subarray(half));
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
after(() => { server.closeAllConnections(); server.close(); });
beforeEach(() => { requests = []; replies = []; });

const cfg = (provider: ProviderConfig['provider']): ProviderConfig => ({
  provider, ollamaUrl: base, ollamaModel: 'gemma:4b', openaiUrl: `${base}/v1`, openaiKey: 'k', openaiModel: 'm',
  claudeBaseUrl: base, claudeApiKey: 'k', claudeModel: 'claude-sonnet-5-6', phoneModel: 'e2b',
});

for (const provider of ['claude', 'openai', 'ollama'] as const) {
  test(`${provider}: streams, reports progress and returns a valid app`, async () => {
    const seen: GenerationProgress[] = [];
    const r = await generateModule('demo', { provider: cfg(provider), language: 'it', onProgress: (p) => seen.push(p) });
    assert.ok(r.ok, r.ok ? '' : r.error);
    assert.match(r.data.code, /è fatta/);
    assert.equal(r.attempts, 1);
    assert.ok(seen.some((p) => p.blueprint.name === 'Demo'));
    assert.equal(seen.at(-1)?.phase, 'testing');
  });
}

test('claude request uses only parameters current models accept', async () => {
  await generateModule('demo', { provider: cfg('claude') });
  const { url, body, headers } = requests[0];
  assert.equal(url, '/v1/messages');
  assert.equal(body.temperature, undefined);
  assert.deepEqual(body.output_config, { effort: 'medium' });
  assert.equal(headers['x-api-key'], 'k');
});

test('a crashing app is sent back with its error and repaired', async () => {
  replies = [{ text: BROKEN }, { text: GOOD }];
  const r = await generateModule('demo', { provider: cfg('claude') });
  assert.ok(r.ok);
  assert.equal(r.attempts, 2);
  const [first, answer, repair] = requests[1].body.messages;
  assert.match(first.content, /demo/);
  assert.equal(answer.content, BROKEN);
  assert.match(repair.content, /"go"/);
});

test('gives up after three attempts with the real reason', async () => {
  replies = [{ text: BROKEN }, { text: 'not json' }, { text: BROKEN }];
  const r = await generateModule('demo', { provider: cfg('openai') });
  assert.ok(!r.ok && r.code === 'invalid' && /go/.test(r.error));
});

test('provider failures map to actionable codes', async () => {
  const code = async (reply: (typeof replies)[number]) => {
    replies = [reply];
    const r = await generateModule('demo', { provider: cfg('claude') });
    return r.ok ? 'ok' : r.code;
  };
  assert.equal(await code({ status: 401 }), 'auth');
  assert.equal(await code({ status: 404 }), 'model');
  assert.equal(await code({ status: 429 }), 'rate');
  assert.equal(await code({ status: 529 }), 'server');
  assert.equal(await code({ status: 400, text: 'Your credit balance is too low' }), 'credit');
  assert.equal(await code({ text: '', stop: 'refusal' }), 'refusal');
  const down = await generateModule('x', { provider: { ...cfg('ollama'), ollamaUrl: 'http://127.0.0.1:1' } });
  assert.ok(!down.ok && down.code === 'network');
});

test('generation can be cancelled', async () => {
  replies = [{ hang: true }];
  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), 40);
  const r = await generateModule('demo', { provider: cfg('claude'), signal: ctrl.signal });
  assert.ok(!r.ok && r.code === 'cancelled');
});

test('refining sends the current app to the model', async () => {
  const baseModule = JSON.parse(GOOD);
  await generateModule('fallo blu', { provider: cfg('ollama'), base: baseModule });
  const user = requests[0].body.messages[1].content;
  assert.match(user, /fallo blu/);
  assert.ok(user.includes(JSON.stringify(baseModule.code)));
});

test('lists models for the connection check', async () => {
  assert.deepEqual(await listProviderModels(cfg('ollama')), ['gemma:4b']);
  assert.deepEqual(await listProviderModels(cfg('openai')), ['m1']);
});

test('typical malformed JSON is repaired', () => {
  assert.deepEqual(parseModelJson('Ecco:\n```json\n{"a":"x\ny","b":[1,2,],}\n``` fine }'), { a: 'x\ny', b: [1, 2] });
  assert.deepEqual(parseModelJson(`{"c":"it\\'s"}`), { c: "it's" });
  assert.deepEqual(parseModelJson('{"a":[{"b":"} x"}'), { a: [{ b: '} x' }] });
  assert.throws(() => parseModelJson('{"a":"cut'));
  assert.deepEqual(parseModelJson('{"a":{"flex": 2"}},"b":[{"flex":1"}],"c":"x {"} fine'.replace('}},', '},')), { a: { flex: 2 }, b: [{ flex: 1 }], c: 'x {' });
});

test('blueprint reads an incomplete reply', () => {
  const b = readBlueprint('{"manifest":{"name":"Spese","icon":"wallet"},"ui":{"type":"screen","title":"S","components":[{"type":"stat","bind":"t","label":"Totale"},{"type":"button","text":"Aggiu');
  assert.equal(b.name, 'Spese');
  assert.deepEqual(b.nodes.map((n) => n.type), ['stat', 'button']);
  assert.equal(b.nodes[0].label, 'Totale');
});

test('blueprint keeps side-by-side components together', () => {
  const b = readBlueprint('{"manifest":{},"ui":{"type":"screen","components":[{"type":"text","text":"a } {"},{"type":"box","direction":"row","components":[{"type":"button","text":"7"},{"type":"button","text":"8"}]},{"type":"button","text":"ok"}');
  const [text, seven, eight, ok] = b.nodes;
  assert.equal(text.row, undefined);
  assert.ok(seven.row !== undefined && seven.row === eight.row);
  assert.equal(ok.row, undefined);
});

const DEAD = app('return {};');

/** Il modello dichiara che la richiesta non si può fare a blocchi: si passa al codice libero. */
const NOT_BLOCKS = { text: '{"plan":"","possible":false,"name":"x","sections":[]}' };
const blocks = (text: string, name = 'Suoni') => JSON.stringify({ plan: '', possible: true, name, icon: 'star', color: '#22c55e', data: [], sections: [{ title: 'Uno', items: [{ type: 'button', text: 'Suona', do: [{ act: 'sound', sound: 'bell' }] }, { type: 'text', text }] }] });

test('local models fill in a spec: mistakes go back to them, changes keep the app identity', async () => {
  replies = [{ text: blocks('{boh}') }, { text: blocks('Pronto') }];
  const made = await generateModule('voglio un suono', { provider: cfg('ollama'), language: 'it' });
  assert.ok(made.ok && made.attempts === 2);
  assert.deepEqual(requests[0].body.format.required.slice(0, 2), ['plan', 'possible']);
  assert.match(requests[1].body.messages[3].content, /"boh", which does not exist/);
  replies = [{ text: blocks('Cambiato', 'Altro nome') }];
  const changed = await generateModule('cambia', { provider: cfg('ollama'), base: made.data });
  assert.ok(changed.ok && changed.data.manifest.id === 'suoni' && /Cambiato/.test(changed.data.code));
  assert.match(requests[2].body.messages[1].content, /spec of an existing app[^]*Pronto/);
});

test('ollama gets a schema and a length limit, and falls back when schemas are not supported', async () => {
  replies = [NOT_BLOCKS, { status: 400, text: 'invalid format: expected "json"' }, { text: GOOD }];
  const r = await generateModule('demo', { provider: cfg('ollama') });
  assert.ok(r.ok);
  assert.deepEqual(requests[1].body.format.required, ['plan', 'manifest', 'ui', 'code']);
  assert.ok(requests[0].body.options.num_predict > 0);
  assert.equal(requests[0].body.think, false);
  assert.equal(requests[2].body.format, 'json');
});

test('an app that starts but does nothing is sent back, and kept if no better one arrives', async () => {
  replies = [NOT_BLOCKS, { text: DEAD }, { text: GOOD }];
  const fixed = await generateModule('demo', { provider: cfg('ollama') });
  assert.ok(fixed.ok && /è fatta/.test(fixed.data.code));
  assert.match(requests[2].body.messages[3].content, /never changes anything/);
  replies = [NOT_BLOCKS, { text: DEAD }, { text: BROKEN }, { text: 'not json' }];
  const kept = await generateModule('demo', { provider: cfg('ollama') });
  assert.ok(kept.ok && kept.attempts === 1);
  replies = [NOT_BLOCKS, { text: DEAD }, { status: 500 }];
  assert.ok((await generateModule('demo', { provider: cfg('ollama') })).ok);
});

test('endless repetition is recognised, similar rows are not', () => {
  assert.equal(isLooping('inizio ' + 'Aggiungo un altro elemento alla lista degli esercizi. '.repeat(200)), true);
  assert.equal(isLooping(`{"a":1${'\n    '.repeat(120)}`), true);
  const keys = Array.from({ length: 80 }, (_, i) => `{"type":"button","id":"k${i}","text":"${i}","action":"press","actionInput":{"key":"${i}"},"layout":{"flex":1}}`).join(',');
  assert.equal(isLooping(keys), false);
});

test('action games must use the canvas, other requests cannot', () => {
  const variants = (r: string) => JSON.stringify(appSchema(gameModeOf(r)).properties);
  assert.equal(gameModeOf('Un gioco spaziale: trascino l’astronave per schivare'), 'canvas');
  assert.equal(gameModeOf('gioco per bambini: prendo le stelle'), 'canvas');
  assert.equal(gameModeOf('gioco del tris'), 'none');
  assert.equal(gameModeOf('segnapunti per quattro giocatori'), 'none');
  assert.equal(gameModeOf('lista della spesa, trascino per ordinare'), 'none');
  assert.ok(!variants('gioco arcade').includes('initialScreen'));
  assert.ok(!variants('calcolatrice').includes('webGame'));
});

test('una risposta finita in soli spazi si chiude da sola', () => {
  assert.equal(closeJson('{"a":[{"b":"x]"}  \n   '), '{"a":[{"b":"x]"}]}');
  assert.equal(closeJson('{"a":[{"b":"x'), '');
});
