import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { generateModule } from '../src/ai/aiClient';
import { confirmedRequest, proposeApp, readProposal } from '../src/ai/proposal';
import { defaultSettings } from '../src/settings/settingsStore';
import { FakeXhr } from './fakeXhr';

(globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest = FakeXhr;
let replies: unknown[] = [];
let asked: { system: string; user: string }[] = [];
const server = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const m = JSON.parse(body).messages as { role: string; content: string }[];
    asked.push({ system: m[0].content, user: m[m.length - 1].content });
    const next = replies.shift();
    res.end(`${JSON.stringify({ message: { content: typeof next === 'string' ? next : JSON.stringify(next) }, done: true, done_reason: 'stop' })}\n`);
  });
});
before(() => new Promise<void>((r) => server.listen(0, '127.0.0.1', () => { provider.ollamaUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`; r(); })));
after(() => { server.close(); });
const provider = { ...defaultSettings(), provider: 'ollama' as const, ollamaUrl: '', ollamaModel: 'finto' };
const start = (...r: unknown[]) => { replies = r; asked = []; };

const plan = { asked: [{ words: 'conta i giri', needs: 'phone' }], name: 'Giri', points: ['1. Un pulsante aggiunge un giro', 'Un suono a ogni giro'], ideas: ['Grafico dei giri'] };

test('proposta: si legge, si ritenta una volta e poi si rinuncia', async () => {
  start('{"asked":[', plan);
  assert.deepEqual(await proposeApp('conta i giri', { provider, language: 'it' }), { name: 'Giri', points: ['Un pulsante aggiunge un giro', 'Un suono a ogni giro'], ideas: ['Grafico dei giri'], cannot: [] });
  start('boh', 'boh');
  assert.equal(await proposeApp('conta i giri', { provider }), undefined);
});

test('proposta: la correzione parte dai punti già accettati', async () => {
  start(plan);
  await proposeApp('conta i giri', { provider }, { name: 'Giri', points: ['Un pulsante aggiunge un giro'], ideas: [], cannot: [] }, 'aggiungi una foto');
  assert.ok(asked[0].user.includes('Un pulsante aggiunge un giro') && asked[0].user.includes('aggiungi una foto'));
});

test('proposta: ciò che è impossibile non viene promesso', () => {
  const gate = readProposal(JSON.stringify({ asked: [{ words: 'apri il cancello di casa', needs: 'controls_other_devices' }], name: 'Cancello', points: ['Un pulsante invia un comando per aprire il cancello'], ideas: [] }));
  assert.deepEqual(gate, { name: 'Cancello', points: [], ideas: [], cannot: [{ words: 'apri il cancello di casa', limit: 'controls_other_devices' }] });
});

const spec = (sound: boolean) => ({ plan: 'p', possible: true, name: 'Giri', icon: 'flag', color: '#22c55e', data: [{ key: 'giri', value: '0' }], sections: [{ title: 'Giri', items: [{ type: 'text', text: '{giri}', size: 'huge' }, { type: 'button', text: 'Giro', do: [{ act: 'set', key: 'giri', to: 'giri + 1' }, ...(sound ? [{ act: 'sound', sound: 'bell' }] : [])] }] }] });
const points = ['Un pulsante aggiunge un giro', 'Un effetto quando il giro finisce'];
const checks = (second: boolean) => ({ checks: [{ n: 1, where: 'Giro', present: true }, { n: 2, where: 'bell', present: second }] });

test('un punto confermato che manca torna al modello e viene aggiunto', async () => {
  start(spec(false), checks(false), spec(true), checks(true));
  const res = await generateModule('conta i giri', { provider, language: 'it', points });
  assert.ok(res.ok && res.attempts === 2 && !res.missing, JSON.stringify(res).slice(0, 300));
  assert.ok(asked[0].user.includes(confirmedRequest('conta i giri', points)));
  assert.ok(asked[2].user.includes('"Un effetto quando il giro finisce"'));
});

test('un punto che resta fuori viene detto all’utente', async () => {
  start(spec(false), checks(false), spec(false), checks(false), spec(false), checks(false));
  const res = await generateModule('conta i giri', { provider, language: 'it', points });
  assert.ok(res.ok);
  assert.deepEqual(res.missing, [points[1]]);
});
