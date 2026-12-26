import type { MotherApi } from '../capabilities/types';
import type { UiNode } from '../types/uiNodes';
import type { GeneratedModulePayload } from '../types/generatedModule';
import { runAction, tryCompileModuleActions } from './moduleRunner';
import { SPEC_MARK } from '../blocks/mark';
import { rehearse } from '../blocks/rehearsal';
import { checkGame } from './gameCheck';
import { resolveInput } from './template';
import { buttonKey, createTrace, findWiringProblems, noteBrokenValues, noteDataShape, noteIdlePress, shownKeys, traceActions } from './wiringCheck';
import { buildInitialState, isVisible, visibilityOf, collectActions, hasWebGameNode, looksLikeWebGameCode, missingControlValues, walkUi } from './uiTree';

const ACTION_TIMEOUT_MS = 1_500;

/**
 * API finta per il collaudo: stessi metodi di quella reale, nessun effetto sul dispositivo.
 * `flags.network` segnala che l'action dipende da dati remoti che qui non esistono.
 */
export function createDryRunApi(flags: { network: boolean; effect: boolean; saved: boolean; savedRows: boolean }): MotherApi {
  const kv = new Map<string, unknown>();
  const files = new Map<string, string>();
  /** Un'operazione visibile all'utente anche se lo stato non cambia. */
  const ok = async () => { flags.effect = true; };
  const silent = async () => {};
  const opened = async () => { flags.effect = true; return { opened: true }; };
  const vector = async () => ({ x: 0.1, y: 0.2, z: 9.8 });
  const torch = Object.assign(ok, { setEnabled: ok });
  return {
    camera: { takePhoto: async () => ({ uri: 'file:///test.jpg', fileUri: 'file:///test.jpg', width: 100, height: 100 }) },
    audioRecorder: { start: ok, stop: async () => ({ uri: 'file:///test.m4a', durationMs: 1000 }), getLevel: async () => 40 },
    audioPlayer: {
      play: async () => { flags.effect = true; return { durationMs: 1000 }; }, stop: ok, pause: ok, resume: ok,
      getStatus: async () => ({ isPlaying: false, positionMs: 0, durationMs: 1000 }),
    },
    qrScanner: { scan: async () => 'https://example.com' },
    storage: {
      save: async (k, v) => {
        flags.effect = flags.saved = true;
        if (Array.isArray(v) && v.length > 0 && typeof v[0] === 'object') flags.savedRows = true;
        kv.set(k, v === undefined ? null : JSON.parse(JSON.stringify(v))); },
      load: async (k) => (kv.has(k) ? kv.get(k) : null),
      list: async () => [...kv.keys()],
      delete: async (k) => { flags.effect = true; kv.delete(k); },
    },
    network: {
      fetch: async () => {
        flags.network = true;
        return { ok: true, status: 200, text: '{}' };
      },
    },
    notifications: { schedule: async () => { flags.effect = true; return 'test'; } },
    location: {
      getCurrentPosition: async () => ({
        latitude: 41.9, longitude: 12.5, accuracy: 10, altitude: 20, heading: 0, speed: 0, timestamp: Date.now(),
      }),
    },
    sensors: {
      getAccelerometer: vector, getGyroscope: vector, getMagnetometer: vector,
      getBarometer: async () => ({ pressure: 1013 }), getLight: async () => ({ illuminance: 100 }), getSteps: async () => ({ steps: 3 }),
    },
    linking: { openUrl: opened, composeEmail: opened, dialPhone: opened, sendSms: opened },
    torch,
    files: {
      save: async (k, uri) => { files.set(k, uri); return { uri }; },
      load: async (k) => files.get(k) ?? null,
      delete: async (k) => { files.delete(k); },
      list: async () => [...files.keys()],
    },
    clipboard: { set: ok, get: async () => '' },
    haptics: { impact: silent, notification: silent, selection: silent },
    share: { text: async () => { flags.effect = true; return { shared: true }; }, file: async () => { flags.effect = true; return { shared: true }; } },
    tts: { speak: ok, stop: ok, isSpeaking: async () => false },
    sound: { play: ok, stop: ok },
    modules: {
      list: async () => [],
      run: async () => { flags.network = true; return {}; },
    },
  };
}

type Step = { action: string; button?: string; input: () => Record<string, unknown>; skip?: () => boolean; load?: boolean };

function buildSteps(ui: UiNode, getState: () => Record<string, unknown>): Step[] {
  const load: Step[] = [];
  const taps: Step[] = [];
  const items: Step[] = [];
  const seen = new Set<string>();
  const conditions = visibilityOf(ui);
  walkUi(ui, (n) => {
    // Un comando nascosto non può essere premuto: provarlo darebbe errori che l'utente non vedrà mai.
    const hidden = () => (conditions.get(n) ?? []).some((c) => !isVisible(c, getState()));
    if (n.type === 'screen' && n.onFocus) load.push({ action: n.onFocus, input: () => ({}), load: true });
    if (n.type === 'button' && n.action && !n.navigate) {
      const key = buttonKey(n.action, n.actionInput);
      if (!seen.has(key)) taps.push({ action: n.action, button: key, skip: hidden, input: () => resolveInput(n.actionInput, getState()) });
      seen.add(key);
    }
    if ((n.type === 'switch' || n.type === 'slider' || n.type === 'select') && n.action) {
      const { action, bind } = n;
      taps.push({ action, skip: hidden, input: () => ({ value: getState()[bind] }) });
    }
    if (n.type === 'timer') {
      taps.push({ action: n.tickAction, input: () => ({ timerId: n.id, tick: true, intervalMs: n.intervalMs ?? 1000, now: Date.now() }) });
    }
    if (n.type === 'list') {
      const first = () => {
        const rows = getState()[n.bind];
        return Array.isArray(rows) && rows.length > 0 ? rows[0] : undefined;
      };
      for (const action of [n.toggleAction, n.itemAction, n.deleteAction]) {
        if (!action) continue;
        items.push({
          action,
          skip: () => first() === undefined || hidden(),
          input: () => {
            const item = first();
            return { item, index: 0, id: (item as { id?: unknown } | undefined)?.id };
          },
        });
      }
    }
  });
  return [...load, ...taps, ...items];
}

/** Riempie i campi vuoti con valori plausibili, come farebbe chi prova l'app. */
function fillInputs(ui: UiNode, state: Record<string, unknown>): Record<string, unknown> {
  const next = { ...state };
  walkUi(ui, (n) => {
    if ((n.type === 'input' || n.type === 'textarea') && !next[n.bind]) {
      next[n.bind] = n.type === 'input' && n.keyboardType && n.keyboardType !== 'default' ? '12' : 'Test 12';
    }
  });
  return next;
}

/** Salvare non è un effetto visibile: non deve far sembrare utile un pulsante. */
function withoutStorageNoise(api: MotherApi, seen: { count: number }): MotherApi {
  const save = api.storage.save;
  return { ...api, storage: { ...api.storage, save: async (k, v) => { const n = seen.count; await save(k, v); seen.count = n; } } };
}

export type SmokeTestResult =
  /** `warnings`: l'app parte, ma qualcosa probabilmente non funziona come dovrebbe. */
  | { ok: true; ran: number; warnings: string[] }
  | { ok: false; error: string };

/**
 * Prova davvero ogni action su un'API simulata, prima a campi vuoti e poi compilati.
 * Un errore qui torna al modello come richiesta di correzione, invece di arrivare all'utente.
 */
export async function smokeTestModule(mod: GeneratedModulePayload): Promise<SmokeTestResult> {
  if (hasWebGameNode(mod.ui) || looksLikeWebGameCode(mod.code)) {
    const game = checkGame(mod.code);
    return game.ok ? { ...game, ran: 0 } : game;
  }
  const compiled = tryCompileModuleActions(mod.code);
  if (!compiled.ok) return { ok: false, error: compiled.error };

  const flags = { network: false, effect: false, saved: false, savedRows: false };
  const trace = createTrace();
  const actions = traceActions(compiled.actions, trace);
  const effective = new Set<string>();
  const shown = shownKeys(mod.ui);
  let afterLoad: Record<string, unknown> | undefined;
  const api = createDryRunApi(flags);
  let state = buildInitialState(mod.ui);
  const steps = buildSteps(mod.ui, () => state);
  const covered = new Set(steps.map((s) => s.action));
  for (const name of collectActions(mod.ui)) {
    if (!covered.has(name)) steps.push({ action: name, input: () => ({}) });
  }

  let ran = 0;
  let usedNetwork = false;
  // L'ultima passata è al contrario: un tasto "azzera" premuto per primo nasconderebbe l'effetto di quelli dopo.
  const passes = [
    { order: steps, filled: false, strict: true },
    { order: steps, filled: true, strict: true },
    { order: [...steps].reverse(), filled: true, strict: false },
  ];
  for (const { order, filled, strict } of passes) {
    for (const step of order) {
      if (!step.load) afterLoad ??= { ...state };
      if (!step.load) state = { ...missingControlValues(mod.ui, state), ...state };
      if (step.skip?.()) continue;
      if (filled) state = fillInputs(mod.ui, state);
      flags.network = false;
      flags.effect = flags.saved = false;
      try {
        const patch = await runAction(actions, step.action, api, step.input(), state, {
          timeoutMs: ACTION_TIMEOUT_MS,
          silent: true,
        });
        const changed = Object.keys(patch).some((k) => k === '__navigate' || JSON.stringify(patch[k]) !== JSON.stringify(state[k]));
        if (step.button && (changed || flags.effect || flags.network)) effective.add(step.button);
        else if (step.button) noteIdlePress(trace, step.button, state, patch);
        if (!flags.network) noteBrokenValues(trace, shown, step.action, patch);
        delete patch.__navigate;
        state = { ...state, ...patch };
        if (flags.saved) trace.savers.add(step.action);
        if (!flags.network) noteDataShape(trace, mod.ui, state);
        usedNetwork ||= flags.network;
        ran++;
      } catch (e) {
        if (flags.network) {
          usedNetwork = true;
          continue;
        }
        if (!strict) continue;
        return {
          ok: false,
          error: `L'action "${step.action}" va in errore ${filled ? 'con i campi compilati' : 'al primo avvio, con i campi vuoti'}: ${(e as Error).message}`,
        };
      }
    }
  }
  // Un tasto può essere fermo solo perché la partita era finita: riprova dallo stato iniziale.
  for (const step of steps) {
    if (!step.button || effective.has(step.button) || !trace.idlePress.has(step.button)) continue;
    state = fillInputs(mod.ui, { ...missingControlValues(mod.ui, afterLoad ?? {}), ...afterLoad });
    flags.effect = false;
    try {
      const patch = await runAction(compiled.actions, step.action, api, step.input(), state, { timeoutMs: ACTION_TIMEOUT_MS, silent: true });
      if (flags.effect || Object.keys(patch).some((k) => JSON.stringify(patch[k]) !== JSON.stringify(state[k]))) effective.add(step.button);
    } catch { /* già segnalato sopra, se conta */ }
  }
  // Con dati remoti simulati non si può dire se un valore vuoto sia un errore dell'app.
  trace.savedRows = flags.savedRows;
  if (mod.code.startsWith(SPEC_MARK)) {
    const seen = { network: false, saved: false, savedRows: false, count: 0, get effect() { return false; }, set effect(v: boolean) { if (v) this.count++; } };
    return { ok: true, ran, warnings: await rehearse(mod, withoutStorageNoise(createDryRunApi(seen), seen), () => seen.count) };
  }
  const warnings = usedNetwork ? [] : findWiringProblems(mod.ui, mod.code, compiled.actions, trace, effective, afterLoad ?? state);
  return { ok: true, ran, warnings };
}
