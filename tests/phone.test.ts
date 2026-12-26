import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { generateModule } from '../src/ai/aiClient';
import { PHONE_MODELS, setPhoneEngine } from '../src/ai/phone';
import { chat, isProviderReady, type ChatRequest } from '../src/ai/providers';
import { aiStatus } from '../src/settings/aiStatus';
import { chooseWhere, defaultSettings } from '../src/settings/settingsStore';

const provider = { ...defaultSettings(), provider: 'phone' as const, phoneModel: 'e2b' as const };
const ask = (over: Partial<ChatRequest> = {}) => chat(provider, { system: 's', messages: [{ role: 'user', content: 'u' }], ...over });
const codeOf = (p: Promise<unknown>) => p.then(() => 'ok', (e) => e.code);
afterEach(() => setPhoneEngine(undefined));

const spec = { plan: 'p', possible: true, name: 'Giri', icon: 'flag', color: '#22c55e', data: [{ key: 'giri', value: '0' }], sections: [{ title: 'Giri', items: [{ type: 'text', text: '{giri}', size: 'huge' }, { type: 'button', text: 'Giro', do: [{ act: 'set', key: 'giri', to: 'giri + 1' }] }] }] };

test('telefono: l’app nasce dalla scheda, con lo schema imposto al modello', async () => {
  const seen: { model: string; schema: boolean; max: number }[] = [];
  setPhoneEngine(async (model, req) => { seen.push({ model: model.id, schema: Boolean(req.schema), max: req.maxTokens }); return { text: JSON.stringify(spec), stop: 'end' }; });
  const res = await generateModule('conta i giri', { provider, language: 'it' });
  assert.ok(res.ok, JSON.stringify(res));
  assert.deepEqual(seen[0], { model: 'e2b', schema: true, max: 6000 });
});

test('telefono: una richiesta alla volta, e un errore non blocca la successiva', async () => {
  let busy = 0; let most = 0; let n = 0;
  setPhoneEngine(async () => { most = Math.max(most, ++busy); await new Promise((r) => setTimeout(r, 5)); busy--; if (++n === 1) throw new Error('boh'); return { text: '{}', stop: 'end' }; });
  const all = await Promise.allSettled([ask(), ask(), ask()]);
  assert.deepEqual(all.map((r) => r.status), ['rejected', 'fulfilled', 'fulfilled']);
  assert.equal(most, 1);
});

test('telefono: motore assente, modello assente, annullamento e risposta tagliata', async () => {
  assert.equal(await codeOf(ask()), 'phoneEngine');
  assert.equal(await codeOf(chat({ ...provider, phoneModel: '' }, { system: '', messages: [] })), 'phoneModel');
  setPhoneEngine(async () => ({ text: '{', stop: 'length' }));
  assert.equal(await codeOf(ask()), 'truncated');
  const ctrl = new AbortController();
  setPhoneEngine(async () => { ctrl.abort(); return { text: '{', stop: 'end' }; });
  assert.equal(await codeOf(ask({ signal: ctrl.signal })), 'cancelled');
});

test('telefono: pronto solo con un modello scelto; file e revisione sono fissi', () => {
  assert.equal(isProviderReady(provider), true);
  assert.equal(isProviderReady({ ...provider, phoneModel: '' }), false);
  for (const m of Object.values(PHONE_MODELS)) assert.match(m.url, new RegExp(`^https://huggingface\\.co/ggml-org/.+/resolve/[0-9a-f]{40}/${m.file}$`));
});

test('impostazioni: telefono e AI esterna si escludono, e si torna a quella di prima', () => {
  const claude = { ...defaultSettings(), provider: 'claude' as const, claudeApiKey: 'k' };
  const phone = { ...claude, ...chooseWhere(claude, 'phone') };
  assert.equal(phone.provider, 'phone');
  assert.deepEqual(chooseWhere(phone, 'phone'), {});
  const back = { ...phone, ...chooseWhere(phone, 'remote') };
  assert.equal(back.provider, 'claude');
  assert.equal(back.claudeApiKey, 'k');
  assert.deepEqual(chooseWhere(back, 'remote'), {});
});

test('impostazioni: lo stato dice sempre cosa manca davvero', () => {
  const none = { state: 'none' as const, bytes: 0 }; const ready = { state: 'ready' as const, bytes: PHONE_MODELS.e2b.bytes };
  const phone = { ...defaultSettings(), provider: 'phone' as const };
  const kind = (s: Parameters<typeof aiStatus>[0], e2b: Parameters<typeof aiStatus>[1]['items']['e2b'], supported = true) => aiStatus(s, { supported, items: { e2b, e4b: none } }).kind;
  assert.equal(kind(phone, none), 'missing');
  assert.equal(kind(phone, { state: 'loading', bytes: 5 }), 'loading');
  assert.equal(kind(phone, { state: 'part', bytes: 5 }), 'paused');
  assert.equal(kind(phone, ready), 'choose');
  assert.equal(kind({ ...phone, phoneModel: 'e2b' }, ready), 'ready');
  assert.equal(kind({ ...phone, phoneModel: 'e2b' }, none), 'missing');
  assert.equal(kind({ ...phone, phoneModel: 'e2b' }, ready, false), 'unsupported');
  const local = { ...defaultSettings(), ollamaUrl: 'http://localhost:11434' };
  assert.equal(kind(local, none), 'setup');
  assert.equal(kind({ ...local, ollamaChecked: local.ollamaUrl }, none), 'ready');
  assert.deepEqual(aiStatus({ ...local, claudeApiKey: 'k' }, { items: { e2b: none, e4b: none } }), { kind: 'other', name: 'Claude' });
});
