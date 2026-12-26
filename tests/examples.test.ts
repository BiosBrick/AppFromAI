import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EXAMPLES, findExample } from '../src/ai/examples';
import type { MotherApi } from '../src/capabilities/types';
import { runAction, tryCompileModuleActions } from '../src/modules/moduleRunner';
import { validateGeneratedModule } from '../src/modules/moduleValidator';
import { smokeTestModule } from '../src/modules/smokeTest';

console.log = () => {};

const noop = async () => {};
/** Esegue le action in sequenza, come farebbe chi usa l'app. */
function open(id: string) {
  const compiled = tryCompileModuleActions(EXAMPLES.find((e) => e.id === id)!.module.code);
  assert.ok(compiled.ok);
  const kv = new Map<string, unknown>();
  const api = { haptics: { impact: noop, notification: noop, selection: noop }, storage: { load: async (k: string) => kv.get(k) ?? null, save: async (k: string, v: unknown) => { kv.set(k, v); } } } as unknown as MotherApi;
  let state: Record<string, any> = {};
  return async (action: string, input: Record<string, unknown> = {}, typed: Record<string, unknown> = {}) => {
    state = { ...state, ...typed };
    state = { ...state, ...(await runAction(compiled.actions, action, api, input, state)) };
    return state;
  };
}

for (const e of EXAMPLES) {
  test(`example ${e.id} passes the same checks as generated apps`, async () => {
    const v = validateGeneratedModule(JSON.parse(JSON.stringify(e.module)));
    assert.ok(v.ok, v.ok ? '' : v.error);
    const s = await smokeTestModule(v.module);
    assert.deepEqual(s.ok ? s.warnings : s.error, []);
  });
}

test('examples match requests in several languages', () => {
  assert.equal(findExample('crea una calcolatrice app')?.id, 'calculator');
  assert.equal(findExample('Un quiz sulle capitali')?.id, 'quiz');
  assert.equal(findExample('Diario di palestra con grafico')?.id, 'tracker');
  assert.equal(findExample('un gioco spaziale')?.id, 'game');
  assert.equal(findExample('gioco del tris'), undefined);
  assert.equal(findExample('timer per il tè')?.id, 'timer');
  assert.equal(findExample('la mia cantina')?.id, 'collection');
});

test('the calculator example calculates', async () => {
  const run = async (keys: string) => {
    const go = open('calculator');
    let s = await go('clear');
    for (const k of keys) s = await (/[\d.]/.test(k) ? go('digit', { d: k }) : k === '=' ? go('equals') : k === '%' ? go('percent') : k === 'n' ? go('negate') : go('operator', { op: k }));
    return s.display;
  };
  assert.equal(await run('12+7='), '19');
  assert.equal(await run('12.5×8='), '100');
  assert.equal(await run('2+3×4='), '20');
  assert.equal(await run('7÷0='), '0');
  assert.equal(await run('0.1+0.2='), '0.3');
  assert.equal(await run('5n+8='), '3');
  assert.equal(await run('5+3=2'), '2');
});

test('the quiz example plays to the end and remembers the result', async () => {
  const go = open('quiz');
  let s = await go('load');
  while (s.phase !== 'over') {
    assert.equal(s.options.length, 4);
    s = await go('answer', { index: s.options.indexOf(s.right) });
    s = await go('next');
  }
  assert.equal(s.score, s.total);
  assert.equal(s.best, s.total);
  assert.equal(s.history.length, 1);
});

test('the tracker example separates series and rejects bad values', async () => {
  const go = open('tracker');
  await go('load');
  assert.equal((await go('add', {}, { kg: 'x' })).rows.length, 0);
  await go('add', {}, { kg: '80,5' });
  const s = await go('add', {}, { kg: '79' });
  assert.deepEqual([s.last, s.change, s.points.length], [79, -1.5, 2]);
  assert.equal((await go('choose', {}, { who: 'partner' })).rows.length, 0);
});

test('the timer example counts down and pauses', async () => {
  const go = open('timer');
  assert.equal((await go('load')).clock, '2:00');
  let s = await go('start');
  s = await go('tick', {}, { endAt: s.endAt - 30_000 });
  assert.ok(s.left <= 90 && s.clock === '1:30');
  s = await go('pause');
  assert.ok(!s.running && Math.round(s.left) === 90);
});

test('the collection example adds, totals, ticks and removes', async () => {
  const go = open('collection');
  await go('load');
  await go('add', {}, { name: 'Fern', price: '4,50' });
  let s = await go('add', {}, { name: 'Ivy', price: '3' });
  assert.deepEqual([s.count, s.spent, s.rows.length, s.name], [2, 7.5, 2, '']);
  s = await go('toggle', { id: s.rows[0].id });
  assert.equal(s.rows.filter((r: { done: boolean }) => r.done).length > 0, true);
});
