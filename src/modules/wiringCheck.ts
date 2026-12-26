import type { UiNode } from '../types/uiNodes';
import type { CompiledActions } from './moduleRunner';
import { readPath, templateKeys } from './template';
import { collectActions, walkUi } from './uiTree';

/**
 * Durante il collaudo osserva cosa fanno davvero le action, per scoprire le app che
 * non vanno in errore ma non funzionano: pulsanti senza effetto, dati attesi e mai
 * passati, valori letti e mai salvati. I messaggi sono per il modello, non per l'utente.
 */
export type ActionTrace = {
  /** Chiavi di `input` lette ma assenti, per action. */
  missingInput: Map<string, Set<string>>;
  /** Chiavi di `input` lette e presenti, per action. */
  givenInput: Map<string, Set<string>>;
  /** Chiavi di stato lette quando erano vuote, con l'action che le legge. */
  emptyReads: Map<string, string>;
  /** Chiavi di stato che hanno ricevuto un valore. */
  written: Set<string>;
  /** Action che hanno scritto ogni chiave, e action che hanno salvato dati. */
  writers: Map<string, Set<string>>;
  savers: Set<string>;
  /** L'app ha salvato un elenco di elementi. */
  savedRows: boolean;
  /** Elenchi e grafici i cui dati non hanno la forma attesa. */
  misshapen: Map<string, string>;
  /** Ultima pressione senza effetto di ogni pulsante: stato visto e risultato. */
  idlePress: Map<string, string>;
  /** Valori rotti finiti a schermo, con l'action che li ha prodotti. */
  broken: Map<string, string>;
};

export function createTrace(): ActionTrace {
  return { missingInput: new Map(), givenInput: new Map(), emptyReads: new Map(), written: new Set(), writers: new Map(), savers: new Set(), savedRows: false, misshapen: new Map(), idlePress: new Map(), broken: new Map() };
}

const isEmpty = (v: unknown) => v === undefined || v === null;

/** Avvolge le action per registrare letture e scritture, senza cambiarne il comportamento. */
export function traceActions(actions: CompiledActions, trace: ActionTrace): CompiledActions {
  const note = (map: Map<string, Set<string>>, action: string, key: string) => {
    map.set(action, (map.get(action) ?? new Set()).add(key));
  };
  const out: CompiledActions = {};
  for (const [name, fn] of Object.entries(actions)) {
    out[name] = async function (this: unknown, api, passedInput, passedState) {
      // Un'action può chiamarne un'altra senza passarle tutto.
      const input = passedInput ?? {};
      const state = passedState ?? {};
      const seenInput = new Proxy(input, {
        get(target, key) {
          if (typeof key === 'string' && key !== 'toJSON' && key !== 'then') {
            note(isEmpty(target[key]) ? trace.missingInput : trace.givenInput, name, key);
          }
          return Reflect.get(target, key);
        },
      });
      const seenState = new Proxy(state, {
        get(target, key) {
          if (typeof key === 'string' && key !== 'toJSON' && key !== 'then' && isEmpty(target[key]) && !trace.emptyReads.has(key)) {
            trace.emptyReads.set(key, name);
          }
          return Reflect.get(target, key);
        },
        set(target, key, value) {
          if (typeof key === 'string' && !isEmpty(value)) {
            trace.written.add(key);
            note(trace.writers, key, name);
          }
          return Reflect.set(target, key, value);
        },
      });
      const result = await fn.call(this as CompiledActions, api, seenInput, seenState);
      for (const [k, v] of Object.entries((result ?? {}) as Record<string, unknown>)) {
        if (isEmpty(v)) continue;
        trace.written.add(k);
        note(trace.writers, k, name);
      }
      return result;
    };
  }
  return out;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Vero se il codice assegna un valore non vuoto a quella chiave, anche in un ramo mai eseguito dal collaudo. */
function writesKey(code: string, key: string): boolean {
  const k = escapeRe(key);
  return (
    new RegExp(`(^|[{,\\s'"])${k}['"]?\\s*:\\s*(?!null\\b|undefined\\b)`).test(code) ||
    new RegExp(`\\.${k}\\s*=(?!=)|\\[['"]${k}['"]\\]\\s*=(?!=)`).test(code) ||
    new RegExp(`[{,]\\s*${k}\\s*(?=[,}])`).test(code)
  );
}

/** Quante volte il codice assegna la chiave: più di una vuol dire che la aggiorna anche altrove. */
function countWrites(code: string, key: string): number {
  const k = escapeRe(key);
  return [...code.matchAll(new RegExp(`(?<![\\w.])${k}\\s*:|\\.${k}\\s*=(?!=)|[{,]\\s*${k}\\s*(?=[,}])`, 'g'))].length;
}

type Button = { label: string; action: string; key: string; hasInput: boolean };

export function buttonKey(action: string, input: unknown): string {
  return action + JSON.stringify(input ?? {});
}

export function listButtons(ui: UiNode): Button[] {
  const out: Button[] = [];
  walkUi(ui, (n) => {
    if (n.type === 'button' && n.action && !n.navigate) {
      out.push({ label: n.text, action: n.action, key: buttonKey(n.action, n.actionInput), hasInput: Boolean(n.actionInput) });
    }
  });
  return out;
}

/** Chiavi di stato che un controllo o l'host riempiono senza passare dal codice. */
function boundKeys(ui: UiNode): Set<string> {
  const keys = new Set<string>();
  walkUi(ui, (n) => {
    if ('bind' in n && n.bind && ['input', 'textarea', 'switch', 'slider', 'select', 'gameView'].includes(n.type)) keys.add(n.bind);
    if (n.type === 'text' && n.bind && n.text != null) keys.add(n.bind);
    if (n.type === 'timer' && n.activeBind) keys.add(n.activeBind);
    if (n.type === 'audioRecorder' && n.statusBind) keys.add(n.statusBind);
  });
  return keys;
}

/** Action chiamate da qualcosa che non è un pulsante: il loro input lo compone l'host. */
function hostCalledActions(ui: UiNode): Set<string> {
  const out = new Set<string>();
  walkUi(ui, (n) => {
    for (const [prop, value] of Object.entries(n)) {
      if (/^(onFocus|tickAction|itemAction|toggleAction|deleteAction|on\w+Action)$/.test(prop) && typeof value === 'string') out.add(value);
      if (prop === 'action' && n.type !== 'button' && typeof value === 'string') out.add(value);
    }
    if (n.type === 'gamepad') n.buttons.forEach((b) => out.add(b.action));
  });
  return out;
}

const quote = (items: string[]) => items.slice(0, 6).map((x) => `"${x}"`).join(', ');

export function findWiringProblems(
  ui: UiNode,
  code: string,
  actions: CompiledActions,
  trace: ActionTrace,
  effective: ReadonlySet<string>,
  afterLoad: Record<string, unknown>
): string[] {
  const problems: string[] = [];
  const buttons = listButtons(ui);
  const hostCalled = hostCalledActions(ui);
  const explained = new Set<string>();

  for (const action of new Set(buttons.map((b) => b.action))) {
    const missing = [...(trace.missingInput.get(action) ?? [])];
    if (hostCalled.has(action) || missing.length === 0 || trace.givenInput.has(action)) continue;
    explained.add(action);
    const labels = [...new Set(buttons.filter((b) => b.action === action).map((b) => b.label))];
    problems.push(
      `Action "${action}" reads input.${missing[0]}, but the buttons that call it (${quote(labels)}) do not pass it. Add "actionInput": { "${missing[0]}": ... } to each of those buttons, or stop reading it.`
    );
  }

  const bound = boundKeys(ui);
  const lost = [...trace.emptyReads].filter(([k]) => !trace.written.has(k) && !bound.has(k) && !writesKey(code, k));
  for (const [key, action] of lost.slice(0, 4)) {
    problems.push(
      `Action "${action}" reads state.${key}, but no action ever returns a value for "${key}", so it is always empty. Return it from the action that should set it, e.g. return { ${key}: value }.`
    );
  }

  for (const [key, detail] of trace.broken) problems.push(`The screen shows a broken value for "${key}": ${detail}.`);

  problems.push(...trace.misshapen.values());

  if (ui.type === 'navigator') {
    const source = JSON.stringify(ui) + code;
    const lost = Object.keys(ui.screens).filter(
      (name) => name !== ui.initialScreen && !new RegExp(`(?:__)?navigate["']?\\s*:[^,}]*["']${escapeRe(name)}["']`).test(source)
    );
    if (lost.length > 0) {
      problems.push(`Nothing opens the screen ${quote(lost)}, so the user can never see it. Add a button with "navigate": "${lost[0]}" on the first screen.`);
    }
  }

  // {{questions[0].text}} resta per sempre sulla prima domanda.
  const fixedRow = JSON.stringify(ui).match(/\{\{\s*(\w+)\[\d+\]\.[^}]*\}\}/);
  if (fixedRow) {
    problems.push(`The UI shows ${fixedRow[0]}, which is always the same element of "${fixedRow[1]}" and never moves on. Return the current element's fields as their own state keys from every action that changes it, and show those keys.`);
  }

  const called = new Set(collectActions(ui));
  const idle = Object.keys(actions).filter(
    (a) => !called.has(a) && [...code.matchAll(new RegExp(`\\b${escapeRe(a)}\\b`, 'g'))].length < 2 && !/^(load|init|setup|reset|clear|refresh|update|get|format)/i.test(a)
  );
  if (idle.length > 0) {
    problems.push(`The code defines ${quote(idle)}, but nothing in the ui calls them, so the user cannot use them. Add the missing buttons, or remove those actions.`);
  }

  const types = new Set<string>();
  const unset = new Set<string>();
  walkUi(ui, (n) => {
    types.add(n.type);
    if (!['text', 'stat', 'list', 'chart', 'progress', 'image'].includes(n.type) || !('bind' in n) || !n.bind) return;
    const key = n.bind.split(/[.[]/)[0];
    if (!trace.written.has(key) && !bound.has(key) && !writesKey(code, key)) unset.add(key);
  });
  if (unset.size > 0) problems.push(`The UI shows ${quote([...unset])}, but no action ever returns a value for it. Return it where it belongs, or remove that component.`);
  if (trace.savedRows && !['list', 'chart', 'select', 'gameView'].some((t) => types.has(t))) {
    problems.push('The app saves a list of items but no component shows it, so the user never sees them. Add a "list" bound to that array.');
  }

  // Totali calcolati solo all'apertura: dopo un salvataggio restano vecchi finché non si riapre l'app.
  const loaders = new Set<string>();
  walkUi(ui, (n) => { if (n.type === 'screen' && n.onFocus) loaders.add(n.onFocus); });
  const savers = [...trace.savers].filter((a) => !loaders.has(a));
  const stale = new Set<string>();
  walkUi(ui, (n) => {
    if (n.type !== 'stat' && n.type !== 'chart' && n.type !== 'progress') return;
    const writers = trace.writers.get(n.bind);
    if (ui.type === 'screen' && savers.length > 0 && writers && [...writers].every((a) => loaders.has(a)) && countWrites(code, n.bind) <= 1) stale.add(n.bind);
  });
  if (stale.size > 0) {
    problems.push(`${quote([...stale])} are computed only when the screen opens, so they stay old after ${quote(savers)} saves data. Compute them in one shared function and return them from every action that changes the data.`);
  }

  const dead = buttons.filter((b) => trace.idlePress.has(b.key) && !effective.has(b.key) && !explained.has(b.action));
  if (dead.length > 0) {
    problems.push(
      `Pressing these buttons never changes anything: ${quote([...new Set(dead.map((b) => b.label))])}. Make their actions (${quote([...new Set(dead.map((b) => b.action))])}) do their job and return the changed state keys.${dead
        .slice(0, 3)
        .map((b) => (trace.idlePress.has(b.key) ? ` Pressing "${b.label}": ${trace.idlePress.get(b.key)}.` : ''))
        .join('')}`
    );
  }

  const blank = new Set<string>();
  walkUi(ui, (n) => {
    if (n.visibleWhen) return;
    const shown = n.type === 'stat' || n.type === 'progress' || (n.type === 'text' && (n.variant === 'display' || n.variant === 'title') && n.text == null);
    if (shown && 'bind' in n && n.bind && readPath(afterLoad, n.bind) === undefined) blank.add(n.bind);
  });
  for (const key of unset) blank.delete(key);
  if (blank.size > 0) {
    problems.push(`When the app opens these main values are blank: ${quote([...blank])}. Set "onFocus" on the screen to an action that returns a starting value for each of them.`);
  }
  return problems;
}

/** Metodi di `api` che esistono davvero: gli altri vanno segnalati tutti insieme, non uno per tentativo. */
export const API_METHODS: Record<string, string[]> = {
  camera: ['takePhoto'], audioRecorder: ['start', 'stop', 'getLevel'], audioPlayer: ['play', 'stop', 'pause', 'resume', 'getStatus'],
  qrScanner: ['scan'], storage: ['save', 'load', 'delete', 'list'], network: ['fetch'], notifications: ['schedule'],
  location: ['getCurrentPosition'], sensors: ['getAccelerometer', 'getGyroscope', 'getMagnetometer', 'getBarometer', 'getLight', 'getSteps'],
  linking: ['openUrl', 'composeEmail', 'dialPhone', 'sendSms'], torch: ['setEnabled'], files: ['save', 'load', 'delete', 'list'],
  clipboard: ['set', 'get'], haptics: ['impact', 'notification', 'selection'], share: ['text', 'file'],
  tts: ['speak', 'stop', 'isSpeaking'], sound: ['play', 'stop'], modules: ['list', 'run'],
};

export function findUnknownApi(code: string): string[] {
  const out = new Set<string>();
  for (const [, ns, method] of code.matchAll(/\bapi\s*\.\s*(\w+)\s*(?:\.\s*(\w+)\s*)?\(/g)) {
    const known = API_METHODS[ns];
    if (!known) out.add(`api.${ns} does not exist. To show a message, return it as a state key bound to a text.`);
    else if (method && !known.includes(method)) {
      out.add(`api.${ns}.${method} does not exist (api.${ns} has only: ${known.join(', ')}). To show a message, return it as a state key bound to a text.`);
    }
  }
  for (const [, name] of code.matchAll(/(?<![\w.])(alert|confirm|prompt)\s*\(/g)) {
    if (!new RegExp(`function\\s+${name}\\b|\\b${name}\\s*=`).test(code)) out.add(`${name}() does not exist here. Do the action directly and show messages through a state key bound to a text.`);
  }
  if (/\bsetInterval\s*\(/.test(code) || /(?<!=>\s*|\{\s*)\bsetTimeout\s*\(/.test(code)) {
    out.add('setInterval and setTimeout cannot update the screen, so that countdown or animation never moves. Add { "type": "timer", "id": "tick", "tickAction": "tick", "intervalMs": 500, "activeBind": "running" } to the ui, set running to true in the start action, and compute the new values in a tick action.');
  }
  return [...out];
}

function compact(value: Record<string, unknown>): string {
  // I valori assenti vengono per primi: di solito sono la causa.
  const entries = Object.entries(value).sort(([, a], [, b]) => Number(isEmpty(b)) - Number(isEmpty(a)));
  const text = entries.slice(0, 12).map(([k, v]) => {
    const shown = Array.isArray(v) ? `[${v.length} items]` : typeof v === 'object' && v !== null ? '{...}' : JSON.stringify(v)?.slice(0, 40) ?? 'undefined';
    return `${k}: ${shown}`;
  });
  return `{ ${text.join(', ')} }`.replace('{  }', '{}');
}

export function noteIdlePress(trace: ActionTrace, key: string, state: Record<string, unknown>, patch: Record<string, unknown>) {
  trace.idlePress.set(key, `state was ${compact(state)} and the action returned ${compact(patch)}`);
}

/** Chiavi che finiscono a schermo come testo o numero. */
export function shownKeys(ui: UiNode): Set<string> {
  const keys = new Set<string>();
  walkUi(ui, (n) => {
    if ((n.type === 'text' || n.type === 'stat' || n.type === 'progress') && n.bind) keys.add(n.bind);
    const template = n.type === 'text' || n.type === 'button' ? n.text : n.type === 'progress' ? n.label : undefined;
    for (const key of templateKeys(template ?? '')) keys.add(key);
  });
  return keys;
}

/** Campi da cui un elenco ricava il titolo quando quello indicato manca. */
export const PRIMARY_KEYS = ['title', 'name', 'label', 'text', 'description'];

/** Nomi accettati dal grafico per il valore di un punto. */
export function pointValue(point: Record<string, unknown>): unknown {
  return point.value ?? point.y ?? point.total ?? point.amount;
}

/** Controlla che elenchi e grafici ricevano dati nella forma che l'interfaccia sa mostrare. */
export function noteDataShape(trace: ActionTrace, ui: UiNode, state: Record<string, unknown>) {
  walkUi(ui, (n) => {
    if (n.type !== 'list' && n.type !== 'chart') return;
    const rows = state[n.bind];
    if (!Array.isArray(rows) || rows.length === 0 || trace.misshapen.has(n.bind)) return;
    const row = rows[0] as unknown;
    if (n.type === 'chart') {
      const value = typeof row === 'object' && row !== null ? pointValue(row as Record<string, unknown>) : row;
      if (isEmpty(value) || !Number.isFinite(Number(value))) {
        trace.misshapen.set(n.bind, `The chart "${n.bind}" needs an array of { "label": string, "value": number }, but it received ${JSON.stringify(row)?.slice(0, 120)}. Build that array and return it.`);
      }
      return;
    }
    if (typeof row !== 'object' || row === null) return;
    const missingIn = (r: unknown, k: string) => isEmpty((r as Record<string, unknown> | null)?.[k]);
    // Un sottotitolo assente non serve segnalarlo: l'elenco mostra da solo gli altri campi.
    const untitled = (r: unknown) => [n.titleKey as string, ...PRIMARY_KEYS].every((k) => missingIn(r, k));
    const absent = n.titleKey && rows.some(untitled) ? [n.titleKey] : [];
    if (absent.length > 0) {
const bad = rows.find(untitled) as Record<string, unknown>;
      trace.misshapen.set(n.bind, `The list "${n.bind}" shows ${quote(absent)}, but this item has no value for it: ${JSON.stringify(bad).slice(0, 200)}. Use the same key names in ui and code, and do not save items whose required fields are empty.`);
    }
  });
}

export function noteBrokenValues(trace: ActionTrace, shown: ReadonlySet<string>, action: string, patch: Record<string, unknown>) {
  for (const key of shown) {
    const v = patch[key];
    const bad =
      (typeof v === 'number' && !Number.isFinite(v)) ||
      (typeof v === 'string' && /\bNaN\b|\bundefined\b|\[object Object\]|Invalid Date/.test(v)) ||
      (typeof v === 'object' && v !== null);
    if (!bad || trace.broken.has(key)) continue;
    const text = typeof v === 'object' ? 'an object or array, but it must be a string or a number' : `"${String(v).slice(0, 60)}"`;
    trace.broken.set(key, `action "${action}" returned ${text}`);
  }
}
