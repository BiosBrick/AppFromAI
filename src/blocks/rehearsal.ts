import type { MotherApi } from '../capabilities/types';
import type { GeneratedModulePayload } from '../types/generatedModule';
import type { UiNode } from '../types/uiNodes';
import { specOf } from './compile';
import { runAction, tryCompileModuleActions } from '../modules/moduleRunner';
import { interpolate, resolveInput } from '../modules/template';
import { buildInitialState, hasWebGameNode, isVisible, missingControlValues, visibilityOf } from '../modules/uiTree';

/** Il collaudo gira sul telefono: oltre questo tempo si accontenta di ciò che ha visto. */
const BUDGET_MS = 600;
const STEPS = 160;

/**
 * Prova generale di un'app a blocchi: la usa a caso, come un bambino curioso, e riferisce
 * i pulsanti irraggiungibili, quelli senza effetto e i risultati impossibili.
 */
export async function rehearse(mod: GeneratedModulePayload, api: MotherApi, calls: () => number): Promise<string[]> {
  if (mod.ui.type !== 'screen' || hasWebGameNode(mod.ui)) return [];
  const compiled = tryCompileModuleActions(mod.code);
  if (!compiled.ok) return [];
  const visibility = visibilityOf(mod.ui);
  const nodes = [...visibility.keys()];
  let seed = 7;
  const random = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  let state = buildInitialState(mod.ui);
  const run = async (action: string, input: Record<string, unknown>) => {
    const before = calls();
    const old = state;
    const patch = await runAction(compiled.actions, action, api, input, state, { silent: true, timeoutMs: 1000 });
    state = { ...state, ...patch };
    return calls() > before || Object.keys(patch).some((k) => JSON.stringify(patch[k] ?? '') !== JSON.stringify(old[k] ?? ''));
  };
  if (mod.ui.onFocus) await run(mod.ui.onFocus, {});
  state = { ...missingControlValues(mod.ui, state), ...state };

  type Button = Extract<UiNode, { type: 'button' }>;
  const buttons = nodes.filter((n): n is Button => n.type === 'button' && n.action === 'tap');
  const tabs = nodes.find((n) => n.type === 'select' && n.bind === '_tab');
  const seen = new Set<UiNode>();
  const useful = new Set<UiNode>();
  const broken = new Set<string>();
  const shown = (n: UiNode) => (visibility.get(n) ?? []).every((c) => c.startsWith('_tab==') || isVisible(c, state));
  const start = Date.now();
  const pressed = new Map<UiNode, number>();
  for (let step = 0; step < STEPS && Date.now() - start < BUDGET_MS; step++) {
    const visible = nodes.filter(shown);
    for (const n of visible) if (n.type === 'button') seen.add(n);
    // Prima i tasti meno provati, così ognuno ha la sua occasione.
    const choices = visible.filter((n): n is Button => n.type === 'button' && Boolean(n.action)).sort((a, b) => (pressed.get(a) ?? 0) - (pressed.get(b) ?? 0));
    const what = random(10);
    try {
      if (what < 3) {
        const field = visible.filter((n) => 'bind' in n && ['input', 'textarea', 'select', 'slider', 'switch'].includes(n.type) && n !== tabs);
        const n = field[random(field.length)];
        if (!n || !('bind' in n)) continue;
        const value = n.type === 'select' ? n.options[random(n.options.length)]?.value : n.type === 'switch' ? random(2) === 1
          : n.type === 'slider' ? (n.min ?? 0) + random(Math.max(1, Math.floor(((n.max ?? 10) - (n.min ?? 0)) / (n.step || 1)))) * (n.step || 1)
          : n.type === 'input' && n.keyboardType === 'decimal-pad' ? String(1 + random(60)) : n.type === 'input' && /[A-Z]{2}\/[A-Z]{2}/.test(n.placeholder ?? '') ? `${10 + random(18)}/0${1 + random(9)}/2025` : `prova ${random(9)}`;
        state = { ...state, [n.bind as string]: value };
        if ('action' in n && n.action) await run(n.action, {});
      } else if (what < 9 && choices.length > 0) {
        const n = choices[random(Math.min(3, choices.length))];
        pressed.set(n, (pressed.get(n) ?? 0) + 1);
        if (await run(n.action as string, resolveInput(n.actionInput, state))) useful.add(n);
      } else {
        const timers = nodes.filter((n) => n.type === 'timer' && (!n.activeBind || state[n.activeBind]));
        const n = timers[random(timers.length)];
        // A volte lascia passare un po' di tempo, come chi aspetta.
        if (n?.type === 'timer') for (let i = random(3) === 0 ? 45 : 1; i > 0 && (!n.activeBind || state[n.activeBind]) && Date.now() - start < BUDGET_MS; i--) await run(n.tickAction, {});
      }
    } catch { return []; }
    for (const n of nodes) {
      if (n.type === 'stat' && shown(n) && /^(–|-?Infinity|NaN)$/.test(String(state[n.bind]))) broken.add(n.label);
    }
  }
  // Un tasto legato a una data o a una soglia ("da 50 punti in su") può non comparire in una prova breve.
  const slow = new Set<string>();
  JSON.stringify(specOf(mod.code) ?? {}, (_k, v) => { if (v && v.type === 'button' && /\b(days|now|since|hour|time|weekday)\s*\(|[<>]=?\s*\w*\d{2,}/.test(String(v.when))) slow.add(String(v.text)); return v; });
  const nameOf = (n: Button) => interpolate(n.text, state) || n.text;
  const out: string[] = [];
  for (const b of buttons) {
    if (!seen.has(b) && !slow.has(b.text)) out.push(`Button "${nameOf(b)}" never appears: while using the app its "when" was never true. Check the starting values in "data" and which effects change them, or remove "when".`);
    else if (seen.has(b) && (pressed.get(b) ?? 0) >= 4 && !useful.has(b)) out.push(`Button "${nameOf(b)}" was pressed several times and nothing changed. Check its effects.`);
  }
  // Una divisione per zero a campi vuoti è normale: conta solo se non passa mai.
  for (const label of broken) if (nodes.some((n) => n.type === 'stat' && n.label === label && /^(–|-?Infinity|NaN)$/.test(String(state[n.bind])))) out.push(`"${label}" shows no valid number: protect the division with if(divisor > 0, ..., 0).`);
  return out;
}
