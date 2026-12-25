import type { MotherApi } from '../capabilities/types';
import type { UiNode } from '../types/uiNodes';
import type { GeneratedModulePayload } from '../types/generatedModule';
import { runAction, tryCompileModuleActions } from './moduleRunner';
import { buildInitialState, collectActions, hasWebGameNode, looksLikeWebGameCode, missingControlValues, walkUi } from './uiTree';

const ACTION_TIMEOUT_MS = 1_500;

/**
 * API finta per il collaudo: stessi metodi di quella reale, nessun effetto sul dispositivo.
 * `flags.network` segnala che l'action dipende da dati remoti che qui non esistono.
 */
function createDryRunApi(flags: { network: boolean }): MotherApi {
  const kv = new Map<string, unknown>();
  const files = new Map<string, string>();
  const ok = async () => {};
  const opened = async () => ({ opened: true });
  const vector = async () => ({ x: 0.1, y: 0.2, z: 9.8 });
  const torch = Object.assign(ok, { setEnabled: ok });
  return {
    camera: { takePhoto: async () => ({ uri: 'file:///test.jpg', fileUri: 'file:///test.jpg', width: 100, height: 100 }) },
    audioRecorder: { start: ok, stop: async () => ({ uri: 'file:///test.m4a', durationMs: 1000 }) },
    audioPlayer: {
      play: async () => ({ durationMs: 1000 }), stop: ok, pause: ok, resume: ok,
      getStatus: async () => ({ isPlaying: false, positionMs: 0, durationMs: 1000 }),
    },
    qrScanner: { scan: async () => 'https://example.com' },
    storage: {
      save: async (k, v) => { kv.set(k, v === undefined ? null : JSON.parse(JSON.stringify(v))); },
      load: async (k) => (kv.has(k) ? kv.get(k) : null),
      list: async () => [...kv.keys()],
      delete: async (k) => { kv.delete(k); },
    },
    network: {
      fetch: async () => {
        flags.network = true;
        return { ok: true, status: 200, text: '{}' };
      },
    },
    notifications: { schedule: async () => 'test' },
    location: {
      getCurrentPosition: async () => ({
        latitude: 41.9, longitude: 12.5, accuracy: 10, altitude: 20, heading: 0, speed: 0, timestamp: Date.now(),
      }),
    },
    sensors: {
      getAccelerometer: vector, getGyroscope: vector, getMagnetometer: vector,
      getBarometer: async () => ({ pressure: 1013 }), getLight: async () => ({ illuminance: 100 }),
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
    haptics: { impact: ok, notification: ok, selection: ok },
    share: { text: async () => ({ shared: true }), file: async () => ({ shared: true }) },
    tts: { speak: ok, stop: ok, isSpeaking: async () => false },
    modules: {
      list: async () => [],
      run: async () => { flags.network = true; return {}; },
    },
  };
}

type Step = { action: string; input: () => Record<string, unknown>; skip?: () => boolean; load?: boolean };

function buildSteps(ui: UiNode, getState: () => Record<string, unknown>): Step[] {
  const load: Step[] = [];
  const taps: Step[] = [];
  const items: Step[] = [];
  const seen = new Set<string>();
  walkUi(ui, (n) => {
    if (n.type === 'screen' && n.onFocus) load.push({ action: n.onFocus, input: () => ({}), load: true });
    if (n.type === 'button' && n.action && !n.navigate) {
      const key = n.action + JSON.stringify(n.actionInput ?? {});
      if (!seen.has(key)) taps.push({ action: n.action, input: () => ({ ...(n.actionInput ?? {}) }) });
      seen.add(key);
    }
    if ((n.type === 'switch' || n.type === 'slider' || n.type === 'select') && n.action) {
      const { action, bind } = n;
      taps.push({ action, input: () => ({ value: getState()[bind] }) });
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
          skip: () => first() === undefined,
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

export type SmokeTestResult = { ok: true; ran: number } | { ok: false; error: string };

/**
 * Prova davvero ogni action su un'API simulata, prima a campi vuoti e poi compilati.
 * Un errore qui torna al modello come richiesta di correzione, invece di arrivare all'utente.
 */
export async function smokeTestModule(mod: GeneratedModulePayload): Promise<SmokeTestResult> {
  if (hasWebGameNode(mod.ui) || looksLikeWebGameCode(mod.code)) return { ok: true, ran: 0 };
  const compiled = tryCompileModuleActions(mod.code);
  if (!compiled.ok) return { ok: false, error: compiled.error };

  const flags = { network: false };
  const api = createDryRunApi(flags);
  let state = buildInitialState(mod.ui);
  const steps = buildSteps(mod.ui, () => state);
  const covered = new Set(steps.map((s) => s.action));
  for (const name of collectActions(mod.ui)) {
    if (!covered.has(name)) steps.push({ action: name, input: () => ({}) });
  }

  let ran = 0;
  for (const filled of [false, true]) {
    for (const step of steps) {
      if (!step.load) state = { ...missingControlValues(mod.ui, state), ...state };
      if (step.skip?.()) continue;
      if (filled) state = fillInputs(mod.ui, state);
      flags.network = false;
      try {
        const patch = await runAction(compiled.actions, step.action, api, step.input(), state, {
          timeoutMs: ACTION_TIMEOUT_MS,
          silent: true,
        });
        delete patch.__navigate;
        state = { ...state, ...patch };
        ran++;
      } catch (e) {
        if (flags.network) continue;
        return {
          ok: false,
          error: `L'action "${step.action}" va in errore ${filled ? 'con i campi compilati' : 'al primo avvio, con i campi vuoti'}: ${(e as Error).message}`,
        };
      }
    }
  }
  return { ok: true, ran };
}
