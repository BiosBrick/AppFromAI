import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { UiNode } from '../src/types/uiNodes';
import type { MotherApi } from '../src/capabilities/types';
import { runAction, tryCompileModuleActions } from '../src/modules/moduleRunner';
import { smokeTestModule } from '../src/modules/smokeTest';
import { buildInitialState, isVisible, missingControlValues } from '../src/modules/uiTree';
import { validateGeneratedModule } from '../src/modules/moduleValidator';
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
