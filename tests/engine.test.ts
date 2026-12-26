import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { UiNode } from '../src/types/uiNodes';
import type { MotherApi } from '../src/capabilities/types';
import { runAction, tryCompileModuleActions } from '../src/modules/moduleRunner';
import { smokeTestModule } from '../src/modules/smokeTest';
import { buildInitialState, isVisible, missingControlValues } from '../src/modules/uiTree';
import { validateGeneratedModule } from '../src/modules/moduleValidator';
import { checkGame } from '../src/modules/gameCheck';
import { interpolate, resolveInput } from '../src/modules/template';
import { findUnknownApi } from '../src/modules/wiringCheck';
import { scanGeneratedCode } from '../src/security/codeScanner';

console.log = () => {};

const mod = (code: string, components: unknown[] = [], manifest: object = {}, screen: object = {}) => ({
  manifest: { id: 'x', name: 'X', version: '1.0.0', permissions: [], ...manifest },
  ui: { type: 'screen', title: 'X', components, ...screen },
  code,
});
const button = (action: string) => ({ type: 'button', id: action, text: action, action });
const compile = (code: string) => {
  const c = tryCompileModuleActions(code);
  assert.ok(c.ok, c.ok ? '' : c.error);
  return c.actions;
};

test('valid strings survive compilation untouched', async () => {
  const a = compile(`module.exports = { actions: { async go(api, input, state) { return { t: 'L’app: save as pdf // ok' }; } } };`);
  assert.equal((await runAction(a, 'go', {} as MotherApi, {}, {})).t, 'L’app: save as pdf // ok');
});

test('typescript noise and missing braces are repaired', async () => {
  const a = compile(`module.exports = { actions: { async go(api: MotherApi, input: any, state: any) { return { n: 1 }; }`);
  assert.equal((await runAction(a, 'go', {} as MotherApi, {}, {})).n, 1);
});

test('host globals are not reachable from module code', async () => {
  const a = compile(`module.exports = { actions: { async go() { return { f: typeof fetch, w: typeof WebSocket, x: typeof XMLHttpRequest }; } } };`);
  assert.deepEqual(await runAction(a, 'go', {} as MotherApi, {}, {}), { f: 'undefined', w: 'undefined', x: 'undefined' });
});

test('scanner sees code hidden in template literals but not plain strings', () => {
  assert.equal(scanGeneratedCode('const a = `x ${eval("1")} y`;').ok, false);
  assert.equal(scanGeneratedCode('const a = `x ${`${eval("1")}`} y`;').ok, false);
  assert.equal(scanGeneratedCode('const a = "eval(1)"; const b = `eval(1) ${a} {`; const c = 1;').ok, true);
  assert.equal(scanGeneratedCode('(()=>{}).constructor("return this")()').ok, false);
});

test('waiting for a native capability does not time the action out', async () => {
  const a = compile(`module.exports = { actions: { async go(api) { const p = await api.camera.takePhoto(); return { uri: p.uri }; }, async hang() { await new Promise(function () {}); } } };`);
  const api = { camera: { takePhoto: () => new Promise((r) => setTimeout(() => r({ uri: 'ok' }), 120)) } } as unknown as MotherApi;
  assert.equal((await runAction(a, 'go', api, {}, {}, { timeoutMs: 30 })).uri, 'ok');
  await assert.rejects(runAction(a, 'hang', api, {}, {}, { timeoutMs: 30, silent: true }), /Timeout/);
});

test('missing permissions are inferred from the code', () => {
  const v = validateGeneratedModule(mod(`module.exports = { actions: { async go(api) { await api.storage.save('a', 1); return {}; } } };`, [button('go')]));
  assert.ok(v.ok);
  assert.deepEqual(v.module.manifest.permissions, ['storage']);
});

test('loose but understandable UI is normalized instead of rejected', () => {
  const v = validateGeneratedModule(
    mod(`module.exports = { actions: { async go() { return {}; } } };`, [
      { type: 'slider', id: 's', bind: 's', min: '1', max: '9', style: null },
      { type: 'dropdown', bind: 'c', options: ['a', 'b'] },
      { type: 'heading', text: 'Hi', style: { fontWeight: 700, fontSize: '20' } },
    ])
  );
  assert.ok(v.ok, v.ok ? '' : v.error);
});

test('missing actions and broken navigation are rejected', () => {
  assert.equal(validateGeneratedModule(mod('module.exports = { actions: {} };', [button('nope')])).ok, false);
  const nav = { ...mod('module.exports = { actions: {} };'), ui: { type: 'navigator', initialScreen: 'home', screens: { home: { type: 'screen', title: 'H', components: [{ type: 'button', id: 'b', text: 'b', navigate: 'missing' }] } } } };
  assert.match((validateGeneratedModule(nav) as { error: string }).error, /missing/);
});

test('smoke test catches runtime errors before the user does', async () => {
  const run = async (code: string, comps: unknown[]) => {
    const v = validateGeneratedModule(mod(code, comps));
    assert.ok(v.ok, v.ok ? '' : v.error);
    return smokeTestModule(v.module);
  };
  const undef = await run(`module.exports = { actions: { async go(api, input, state) { return { n: state.items.length }; } } };`, [button('go')]);
  assert.equal(undef.ok, false);
  const badApi = await run(`module.exports = { actions: { async go(api) { await api.storage.get('a'); return {}; } } };`, [button('go')]);
  assert.equal(badApi.ok, false);
  const listBug = await run(
    `module.exports = { actions: { async add(api, i, s) { return { rows: (s.rows || []).concat([{ id: '1' }]) }; }, async del(api, input) { return { rows: input.item.tags.map(String) }; } } };`,
    [button('add'), { type: 'list', bind: 'rows', deleteAction: 'del' }]
  );
  assert.equal(listBug.ok, false);
  const remote = await run(`module.exports = { actions: { async go(api) { const r = await api.network.fetch('u'); return { t: JSON.parse(r.text).current.temp }; } } };`, [button('go')]);
  assert.equal(remote.ok, true);
});

test('visibleWhen conditions', () => {
  assert.equal(isVisible('a', { a: [] }), false);
  assert.equal(isVisible('!a', {}), true);
  assert.equal(isVisible('tab==two', { tab: 'two' }), true);
  assert.equal(isVisible("tab != 'two'", { tab: 'two' }), false);
});

test('control defaults never hide the values chosen by the app', () => {
  const ui = mod('', [{ type: 'slider', id: 's', bind: 'kg', min: 20, max: 200 }]).ui as UiNode;
  assert.equal('kg' in buildInitialState(ui), false);
  assert.deepEqual(missingControlValues(ui, {}), { kg: 20 });
  assert.deepEqual(missingControlValues(ui, { kg: 60 }), {});
});

const warningsOf = async (code: string, comps: unknown[], screen: object = {}) => {
  const v = validateGeneratedModule(mod(code, comps, {}, screen));
  assert.ok(v.ok, v.ok ? '' : v.error);
  const s = await smokeTestModule(v.module);
  assert.ok(s.ok, s.ok ? '' : s.error);
  return s.warnings;
};
const press = (text: string, action: string, actionInput?: object) => ({ type: 'button', id: text, text, action, ...(actionInput ? { actionInput } : {}) });

test('state assigned instead of returned still counts', async () => {
  const a = compile(`module.exports = { actions: { async go(api, input, state) { state.a = 1; state.b = 1; return { b: 2 }; } } };`);
  const before = { z: 9 };
  assert.deepEqual(await runAction(a, 'go', {} as MotherApi, {}, before), { a: 1, b: 2 });
  assert.deepEqual(before, { z: 9 });
});

test('wiring check explains apps that start but do not work', async () => {
  const noInput = await warningsOf(`module.exports = { actions: { async op(api, input, state) { return { op: input.value, n: (state.n || 0) + 1 }; } } };`, [press('+', 'op'), press('-', 'op')]);
  assert.match(noInput.join(), /input\.value.*"\+", "-"/);
  const lost = await warningsOf(`module.exports = { actions: { async eq(api, input, state) { return { n: (state.previous || 0) + (state.n || 0) + 1 }; } } };`, [press('=', 'eq')]);
  assert.match(lost.join(), /state\.previous/);
  const dead = await warningsOf(`module.exports = { actions: { async go(api, input, state) { return {}; } } };`, [press('Salva', 'go')]);
  assert.match(dead.join(), /"Salva".*the action returned \{\}/);
  const blank = await warningsOf(`module.exports = { actions: { async go(api, input, state) { return { d: (state.d || '') + '1' }; } } };`, [{ type: 'text', bind: 'd', variant: 'display' }, press('1', 'go')]);
  assert.match(blank.join(), /blank: "d"/);
  const nan = await warningsOf(`module.exports = { actions: { async load() { return { t: 0 }; }, async go(api, input, state) { return { t: Number('x') }; } } };`, [{ type: 'stat', bind: 't', label: 'T' }, press('1', 'go')], { onFocus: 'load' });
  assert.match(nan.join(), /broken value for "t"/);
});

test('wiring check stays silent on working apps', async () => {
  const warnings = await warningsOf(
    `module.exports = { actions: {
      async load(api) { return { d: '0', items: (await api.storage.load('i')) || [] }; },
      async clear() { return { d: '0', editing: null }; },
      async key(api, input, state) { return { d: state.d === '0' ? input.k : state.d + input.k }; },
      async save(api, input, state) { if (!state.name) { return { error: 'Manca il nome' }; } const items = [{ id: String(Date.now()), name: state.name }].concat(state.items); await api.storage.save('i', items); return { items, error: '', name: '' }; },
      async share(api, input, state) { await api.share.text(state.d); return {}; },
      async edit(api, input, state) { return { editing: input.id, name: input.item.name }; }
    } };`,
    [{ type: 'text', bind: 'd', variant: 'display' }, press('C', 'clear'), press('7', 'key', { k: '7' }), { type: 'input', id: 'n', bind: 'name', placeholder: 'Nome' }, press('Salva', 'save'), press('Invia', 'share'), { type: 'text', bind: 'error' }, { type: 'list', bind: 'items', titleKey: 'name', itemAction: 'edit' }],
    { onFocus: 'load' }
  );
  assert.deepEqual(warnings, []);
});

test('unambiguous slips of small models are repaired', async () => {
  const a = compile(`function load(api, input, state) { const d = await api.storage.load('x') || []; return { n: d.length }; }\nmodule.exports = { actions: { load: load, go(api) { await load(api); return { ok: 1 }; }, other(api) { return { k: [1].map((x) => { return x; }) }; } } };`);
  const api = { storage: { load: async () => [1, 2] } } as unknown as MotherApi;
  assert.equal((await runAction(a, 'load', api, {}, {})).n, 2);
  assert.equal((await runAction(a, 'go', api, {}, {})).ok, 1);
  assert.deepEqual((await runAction(a, 'other', api, {}, {})).k, [1]);

  const nav = validateGeneratedModule({ ...mod('module.exports = { actions: {} };'), ui: { type: 'navigator', initialScreen: 'home', screens: {
    home: { type: 'screen', title: 'H', components: [{ type: 'button', id: 'a', text: 'Nuovo', action: 'navigate', actionInput: { target: 'add' } }] },
    add: { type: 'screen', title: 'A', components: [{ type: 'button', id: 'b', text: 'Annulla', action: '__back' }] },
  } } });
  assert.ok(nav.ok, nav.ok ? '' : nav.error);
});

test('hidden buttons are not pressed during the check', async () => {
  const warnings = await warningsOf(
    `module.exports = { actions: { async load() { return { phase: 'a' }; }, async a() { return { phase: 'b', list: [1] }; }, async b(api, input, state) { return { phase: 'a', n: state.list.length + (state.n || 0) }; } } };`,
    [{ type: 'box', direction: 'row', visibleWhen: 'phase==b', components: [press('B', 'b')] }, { ...press('A', 'a'), visibleWhen: 'phase==a' }],
    { onFocus: 'load' }
  );
  assert.deepEqual(warnings, []);
});

test('templates reach nested values', () => {
  const state = { q: { options: ['x', { t: 'y' }] }, n: 3 };
  assert.equal(interpolate('{{q.options[1].t}} {{ state.n }} {{none}}', state), 'y 3 ');
  assert.deepEqual(resolveInput({ a: '{{q.options[0]}}', b: '{{n}}', c: 'n{{n}}', d: 4 }, state), { a: 'x', b: 3, c: 'n3', d: 4 });
});

test('invented api methods are listed together', () => {
  const found = findUnknownApi(`await api.notifications.notification('error'); api.toast('x'); await api.storage.load('a');`);
  assert.equal(found.length, 2);
});

test('wiring check spots empty rows, bad chart data and stale totals', async () => {
  const code = `module.exports = { actions: {
    async load(api) { const rows = (await api.storage.load('r')) || []; return { rows, total: rows.length, points: [] }; },
    async add(api, input, state) { const rows = [{ id: '1', exercise: 'Squat' }].concat(state.rows); await api.storage.save('r', rows); return { rows, points: rows.map((r) => ({ label: r.exercise, count: 1 })) }; } } };`;
  const w = (await warningsOf(code, [{ type: 'stat', bind: 'total', label: 'T' }, { type: 'list', bind: 'rows', titleKey: 'esercizio' }, { type: 'chart', bind: 'points' }, press('Salva', 'add')], { onFocus: 'load' })).join('\n');
  assert.match(w, /shows "esercizio".*"exercise"/);
  assert.match(w, /chart "points"/);
  assert.match(w, /"total" are computed only when the screen opens/);
});

test('a single unmatched action is connected, ambiguous ones are not', () => {
  const code = (names: string[]) => `module.exports = { actions: { ${names.map((n) => `async ${n}() { return {}; }`).join(', ')} } };`;
  const renamed = validateGeneratedModule(mod(code(['operatore', 'loadData']), [button('operator')], {}, { onFocus: 'loadData' }));
  assert.ok(renamed.ok && JSON.stringify(renamed.module.ui).includes('"operatore"'));
  const loaded = validateGeneratedModule(mod(code(['init', 'go']), [button('go')]));
  assert.ok(loaded.ok && loaded.module.ui.type === 'screen' && loaded.module.ui.onFocus === 'init');
  assert.equal(validateGeneratedModule(mod(code(['a', 'b']), [button('c')])).ok, false);
});

test('newlines escaped twice between statements are repaired', async () => {
  const a = compile(String.raw`function one() { return 'a\nb'; }\n\nmodule.exports = { actions: { async go() {\n  return { t: one() }; } } };`);
  assert.equal((await runAction(a, 'go', {} as MotherApi, {}, {})).t, 'a\nb');
});

test('wiring check spots data that is saved or bound but never shown', async () => {
  const w = (await warningsOf(
    `module.exports = { actions: { async add(api, input, state) { const items = (state.items || []).concat([{ id: '1', name: state.name }]); await api.storage.save('i', items); return { items }; } } };`,
    [{ type: 'input', id: 'n', bind: 'name', placeholder: 'N' }, { type: 'text', bind: 'message' }, press('Aggiungi', 'add')]
  )).join('\n');
  assert.match(w, /no component shows it/);
  assert.match(w, /shows "message", but no action/);
});

test('form values are also readable from input, explicit input wins', async () => {
  const a = compile(`module.exports = { actions: { async go(api, input, state) { return { t: input.name + input.id, own: Object.keys(input) }; } } };`);
  assert.deepEqual(await runAction(a, 'go', {} as MotherApi, { id: 2 }, { name: 'Ada', id: 1 }), { t: 'Ada2', own: ['id'] });
});

test('a comment on a one-line program does not swallow the code after it', async () => {
  const a = compile(`module.exports = { actions: { async go(api, input, state) { const n = 1; ${'const pad = 0; '.repeat(1)}// aggiorna il totale if needed (sempre) const total = n + 1; return { total: total, note: '${'x'.repeat(260)}' }; } } };`);
  assert.equal((await runAction(a, 'go', {} as MotherApi, {}, {})).total, 2);
});

test('an empty game screen with app code is rejected, unused actions are reported', async () => {
  const v = validateGeneratedModule(mod('module.exports = { actions: { async digit() { return {}; } } };', [{ type: 'webGame', id: 'g', width: 360, height: 600 }]));
  assert.match(v.ok ? '' : v.error, /normal app/);
  const w = await warningsOf(`module.exports = { actions: { async go(api, i, s) { return { n: (s.n || 0) + 1 }; }, async equals() { return { n: 0 }; } } };`, [press('1', 'go')]);
  assert.match(w.join(), /defines "equals", but nothing/);
});

test('games are played before being delivered', () => {
  const loop = (body: string) => `let x = 10; function loop(t) { ${body} requestAnimationFrame(loop); } canvas.addEventListener('touchmove', function (e) { x = e.touches[0].clientX; }); requestAnimationFrame(loop);`;
  assert.deepEqual(checkGame(loop('ctx.clearRect(0, 0, WIDTH, HEIGHT); ctx.fillRect(x, 5, 9, 9);')), { ok: true, warnings: [] });
  const invented = checkGame('GameKit.setInitialState({}); requestAnimationFrame(function () {});');
  assert.match(invented.ok ? '' : invented.error, /GameKit has only/);
  const late = checkGame(loop('if (t > 3000) { missing.push(1); } ctx.fillRect(1, 1, 1, 1);'));
  assert.match(late.ok ? '' : late.error, /after 3\.\d seconds.*missing/);
  const nan = checkGame(loop('ctx.fillRect(x * undefined, 1, 1, 1);'));
  assert.match(nan.ok ? nan.warnings.join() : '', /NaN/);
  const empty = checkGame('const a = 1;');
  assert.equal(empty.ok && empty.warnings.length, 2);
});

test('an orphan delete action is connected to the only list', () => {
  const v = validateGeneratedModule(mod('module.exports = { actions: { async load() { return { r: [] }; }, async deleteItem() { return {}; }, async other() { return {}; } } };', [{ type: 'list', bind: 'r', titleKey: 't' }], {}, { onFocus: 'load' }));
  assert.ok(v.ok && JSON.stringify(v.module.ui).includes('"deleteAction":"deleteItem"'));
});

test('a field name passed as button input means its value', () => {
  const comps = [{ type: 'input', id: 'p', bind: 'pesoInput', placeholder: 'P' }, press('Salva', 'add', { peso: 'pesoInput', tipo: 'altro' })];
  const uiOf = (code: string) => { const v = validateGeneratedModule(mod(code, comps)); assert.ok(v.ok); return JSON.stringify(v.module.ui); };
  assert.ok(uiOf('module.exports = { actions: { async add(api, input) { return { x: input.peso }; } } };').includes('{"peso":"{{pesoInput}}","tipo":"altro"}'));
  assert.ok(uiOf('module.exports = { actions: { async add(api, input, state) { return { x: state[input.peso] }; } } };').includes('"peso":"pesoInput"'));
});

test('a constant declared twice still runs, other syntax errors quote the line', async () => {
  const a = compile(`module.exports = { actions: { async load(api, input, state) {
    const data = await api.storage.load('k');
    if (!data) return { n: 0 };
    const data = data.items;
    return { n: data.length };
  } } };`);
  const api = { storage: { load: async () => ({ items: [1, 2] }) } } as unknown as MotherApi;
  assert.equal((await runAction(a, 'load', api, {}, {})).n, 2);
  const loose = tryCompileModuleActions(`module.exports = { actions: { async go() { return {}; } },\nconst startValue = { a: 1 };`);
  assert.match(loose.ok ? '' : loose.error, /Look at: const startValue.*before module\.exports/);
});

test('a countdown on setInterval is reported, a finished game is not', async () => {
  assert.match(findUnknownApi('setInterval(function () { n--; }, 1000);').join(), /"type": "timer"/);
  assert.deepEqual(findUnknownApi('await new Promise(function (r) { setTimeout(r, 300); });'), []);
  const code = `module.exports = { actions: { async load() { return { lives: 2 }; }, async hit(api, input, state) { return state.lives > 0 ? { lives: state.lives - 1 } : {}; } } };`;
  const w = await warningsOf(code, [press('A', 'hit', { l: 'A' }), press('B', 'hit', { l: 'B' }), press('C', 'hit', { l: 'C' }), press('D', 'hit', { l: 'D' }), { type: 'stat', bind: 'lives', label: 'L' }], { onFocus: 'load' });
  assert.deepEqual(w, []);
});

test('apostrophes inside strings and helpers that use api are repaired', async () => {
  const a = compile(`async function store(n) { await api.storage.save('n', n); }
module.exports = { actions: { async go(api, input, state) { const q = ['Capitale dell'Australia?', 'c'è', 'l''ultima']; await store(q.length); return { q: q[0], n: q.length, l: q[2] }; } } };`);
  const saved: unknown[] = [];
  const api = { storage: { save: async (_: string, v: unknown) => { saved.push(v); } } } as unknown as MotherApi;
  assert.deepEqual(await runAction(a, 'go', api, {}, {}), { q: "Capitale dell'Australia?", n: 3, l: "l'ultima" });
  assert.deepEqual(saved, [3]);
});

test('a scrambled ending is rebuilt, also together with a missing async', async () => {
  const a = compile(`function first(api) { const v = await api.storage.load('k'); return { n: v || 7 }; }
module.exports = { actions: {
  async load(api) { return first(api); },
  async other(api, input) { return { m: [1].map(function (x) { return x + 1; }) };
  }};
}`);
  const api = { storage: { load: async () => null } } as unknown as MotherApi;
  assert.deepEqual(await runAction(a, 'load', api, {}, {}), { n: 7 });
  assert.deepEqual(await runAction(a, 'other', api, {}, {}), { m: [2] });
});

test('a screen stuck on the first element of a list is reported', async () => {
  const code = `module.exports = { actions: { async load() { return { qs: [{ t: 'a' }], opts: ['x'] }; }, async go(api, i, s) { return { n: (s.n || 0) + 1 }; } } };`;
  const ui = (text: string) => [{ type: 'text', text }, press('ok', 'go')];
  assert.match((await warningsOf(code, ui('{{qs[0].t}}'), { onFocus: 'load' })).join(), /never moves on/);
  assert.deepEqual(await warningsOf(code, ui('{{opts[0]}}'), { onFocus: 'load' }), []);
});

test('a game that declares its canvas again at the end still runs', async () => {
  const code = `function loop() { ctx.fillRect(1, 1, 5, 5); requestAnimationFrame(loop); }\ncanvas.addEventListener('touchmove', function () {});\nconst canvas = document.getElementById('game');\nconst ctx = canvas.getContext('2d');\nrequestAnimationFrame(loop);`;
  const v = validateGeneratedModule(mod(code, [{ type: 'webGame', id: 'g', width: 360, height: 600 }]));
  assert.ok(v.ok, v.ok ? '' : v.error);
  assert.deepEqual(await smokeTestModule(v.module), { ok: true, warnings: [], ran: 0 });
});

test('an action that calls another without passing its state does not break the check', async () => {
  const code = `module.exports = { actions: { async load(api, input, state) { return { n: state.n || 1 }; }, async go(api) { return { n: (await this.load(api)).n + 1 }; } } };`;
  assert.deepEqual(await warningsOf(code, [press('ok', 'go'), { type: 'stat', bind: 'n', label: 'N' }], { onFocus: 'load' }), []);
});

test('an action called by another without parameters sees the current state', async () => {
  const a = compile(`module.exports = { actions: { async load(api, input, state) { return { n: state.n + 1 }; }, async go() { return this.load(); } } };`);
  assert.equal((await runAction(a, 'go', {} as MotherApi, {}, { n: 4 })).n, 5);
});

test('visibility accepts combined conditions, list positions and comparisons', () => {
  const s = { on: true, lat: 41, board: ['X', '', 'O'], n: 3, st: 'go', none: null };
  for (const c of ['on && lat', 'on && !board[1]', 'missing || lat', 'n > 2', 'n<=3', "st==''go''", 'none==null', 'on && st==go', 'missing != x', 'true']) assert.equal(isVisible(c, s), true, c);
  for (const c of ['on && !lat', 'on && !board[0]', 'missing || none', 'n > 3', 'st!=go', 'none!=null']) assert.equal(isVisible(c, s), false, c);
});

test('a screen that nothing opens is reported', async () => {
  const make = (button: object) => ({
    ...mod('module.exports = { actions: {} };'),
    ui: { type: 'navigator', initialScreen: 'home', screens: {
      home: { type: 'screen', title: 'H', components: [button] },
      log: { type: 'screen', title: 'L', components: [{ type: 'text', text: 'ok' }] },
    } },
  });
  const check = async (button: object) => {
    const v = validateGeneratedModule(make(button));
    assert.ok(v.ok, v.ok ? '' : v.error);
    const s = await smokeTestModule(v.module);
    return s.ok ? s.warnings.join() : s.error;
  };
  assert.match(await check({ type: 'text', text: 'x' }), /Nothing opens the screen "log"/);
  assert.equal(await check({ type: 'button', id: 'b', text: 'Log', navigate: 'log' }), '');
});
