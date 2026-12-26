import {
  generatedModuleSchema,
  type GeneratedModulePayload,
  type StoredModule,
} from '../types/generatedModule';
import type { UiNode } from '../types/uiNodes';
import { formatZodError, normalizeGeneratedModuleRaw } from '../ai/normalizeGeneratedModule';
import { reportGenAppError } from '../debug/genAppDebug';
import { scanGeneratedCode } from '../security/codeScanner';
import { finalizeModuleCodeForVm, tryCompileModuleActions } from './moduleRunner';
import { collectActions, hasWebGameNode, looksLikeWebGameCode, renameAction, walkUi } from './uiTree';

function looksLikeWebGameNetworkCode(code: string): boolean {
  return /\b(fetch|XMLHttpRequest|WebSocket|EventSource)\b|\bnavigator\s*\.\s*sendBeacon\b|\bimportScripts\s*\(/.test(code);
}

/** Destinazioni di navigazione inesistenti: porterebbero a una schermata vuota. */
function findBrokenNavigation(ui: UiNode): string[] {
  if (ui.type !== 'navigator') return [];
  const known = new Set(Object.keys(ui.screens));
  const broken = new Set<string>();
  if (!known.has(ui.initialScreen)) broken.add(ui.initialScreen);
  walkUi(ui, (n) => {
    if (n.type === 'button' && n.navigate && n.navigate !== '__back' && !known.has(n.navigate)) broken.add(n.navigate);
  });
  return [...broken];
}

function formatCodeScanError(reason: string): string {
  if (reason.includes('eval(')) {
    return `${reason} — Rigenera senza eval: per calcolatrici usa stato (display, operatore, operandi) e operazioni esplicite tra numeri, non eval sulla stringa del display.`;
  }
  if (reason.includes('Function(') || reason.includes('new Function')) {
    return `${reason} — Non usare Function per valutare espressioni; stesso divieto di eval.`;
  }
  return reason;
}

/**
 * When browser-style game code is detected but the UI lacks a webGame node,
 * inject one so DynamicRenderer routes to WebView instead of Hermes.
 */
function fixUiForWebGame(ui: UiNode): UiNode {
  if (ui.type === 'screen') {
    // Keep any gamepad nodes (they send events via postMessage to WebView)
    const gamepads = ui.components.filter((c) => c.type === 'gamepad');
    return {
      ...ui,
      gap: 0,
      components: [
        { type: 'webGame' as const, id: 'game', width: 360, height: 600 },
        ...gamepads,
      ],
    };
  }
  if (ui.type === 'navigator') {
    // Fix the initial screen inside the navigator
    const initialKey = ui.initialScreen;
    const screens = { ...ui.screens };
    if (screens[initialKey]) {
      const s = screens[initialKey];
      const gamepads = s.components.filter((c) => c.type === 'gamepad');
      screens[initialKey] = {
        ...s,
        gap: 0,
        components: [
          { type: 'webGame' as const, id: 'game', width: 360, height: 600 },
          ...gamepads,
        ],
      };
    }
    return { ...ui, screens };
  }
  return ui;
}

function parses(code: string): boolean {
  try {
    new Function(code);
    return true;
  } catch (e) {
    // Hermes non conosce tutta la sintassi del browser (es. class): lì il giudice è la WebView.
    return /\bclass\b/.test(code) && /class|invalid statement|invalid expression/i.test((e as Error).message);
  }
}

/** Preferisce il sorgente originale; le riparazioni testuali servono solo se non è analizzabile. */
/** Inizio dell'errore di chi disegna una tela di gioco per un'app normale: il client lo usa per vietarla al tentativo dopo. */
export const EMPTY_CANVAS = 'The ui is a "webGame" canvas';

function syntaxErrorOf(code: string): string {
  try {
    new Function(code);
    return '';
  } catch (e) {
    return (e as Error).message;
  }
}

function fixWebGameSource(code: string): string | null {
  // La tela esiste già: ridichiararla in fondo al codice la rende inutilizzabile in tutto ciò che viene prima.
  code = code
    .replace(/^[ \t]*(?:const|let|var)\s+canvas\s*=\s*document\s*\.[^;\n]*;?/gm, '')
    .replace(/^[ \t]*(?:const|let|var)\s+ctx\s*=\s*canvas\s*\.\s*getContext\([^)]*\)\s*;?/gm, '');
  const plain = code.replace(/^\uFEFF/, '').trim();
  if (parses(plain)) return plain;
  const repaired = finalizeModuleCodeForVm(code);
  return parses(repaired) ? repaired : null;
}

/** "actionInput": { "peso": "pesoInput" } passa il nome del campo, non quello che contiene: si intende {{pesoInput}}. */
function fixFieldNamesInInput(ui: UiNode, code: string): void {
  // state[input.campo] usa davvero il nome: lì va lasciato.
  if (/state\s*\[/.test(code)) return;
  const fields = new Set<string>();
  walkUi(ui, (n) => {
    if (['input', 'textarea', 'slider', 'select', 'switch'].includes(n.type) && 'bind' in n && n.bind) fields.add(n.bind);
  });
  walkUi(ui, (n) => {
    if (n.type !== 'button' || !n.actionInput) return;
    for (const [key, value] of Object.entries(n.actionInput)) {
      if (typeof value === 'string' && fields.has(value) && !code.includes(`'${value}'`) && !code.includes(`"${value}"`)) n.actionInput[key] = `{{${value}}}`;
    }
  });
}

/** Collega UI e codice quando l'abbinamento possibile è uno solo. */
function connectLooseActions(ui: UiNode, defined: string[]): void {
  const used = collectActions(ui);
  const missing = used.filter((a) => !defined.includes(a));
  const spare = defined.filter((a) => !used.includes(a));
  if (missing.length === 1 && spare.length === 1) {
    renameAction(ui, missing[0], spare[0]);
    return;
  }
  const lists: Extract<UiNode, { type: 'list' }>[] = [];
  walkUi(ui, (n) => { if (n.type === 'list') lists.push(n); });
  const removers = spare.filter((a) => /^(delete|remove)([A-Z]\w*)?$/.test(a) && !/all$|category|categories/i.test(a));
  if (lists.length === 1 && !lists[0].deleteAction && removers.length === 1) lists[0].deleteAction = removers[0];

  const loader = spare.filter((a) => /^(load|init|setup|onLoad|onFocus|onStart)([A-Z]\w*)?$/.test(a) || a === 'initialize');
  if (ui.type === 'screen' && !ui.onFocus && loader.length === 1) ui.onFocus = loader[0];
}

export type ValidateResult =
  | { ok: true; module: GeneratedModulePayload }
  | { ok: false; error: string };

export function validateGeneratedModule(raw: unknown): ValidateResult {
  const normalized = normalizeGeneratedModuleRaw(raw);
  const parsed = generatedModuleSchema.safeParse(normalized);
  if (!parsed.success) {
    const errText = formatZodError(parsed.error);
    reportGenAppError('moduleValidator.zod', new Error(errText), {
      zodIssues: parsed.error.issues?.slice(0, 20),
      normalizedKeys:
        normalized != null && typeof normalized === 'object'
          ? Object.keys(normalized as object).slice(0, 30)
          : [],
    });
    return { ok: false, error: `Struttura non valida:\n${errText}` };
  }
  // Detect webGame by UI node OR by browser-style code patterns (AI sometimes forgets webGame UI node)
  const uiHasWebGame = hasWebGameNode(parsed.data.ui);
  const codeIsWebGame = looksLikeWebGameCode(parsed.data.code);
  const isWebGame = uiHasWebGame || codeIsWebGame;

  const brokenNav = findBrokenNavigation(parsed.data.ui);
  if (brokenNav.length > 0) {
    return { ok: false, error: `Schermate inesistenti in "navigate" o "initialScreen": ${brokenNav.join(', ')}` };
  }

  if (uiHasWebGame && !codeIsWebGame && /module\s*\.\s*exports|\bactions\s*:/.test(parsed.data.code)) {
    return { ok: false, error: EMPTY_CANVAS + ' but the code defines actions, so the screen would stay empty. This is a normal app: write the ui with texts, buttons, inputs and lists that call those actions.' };
  }

  if (isWebGame) {
    const fixed = fixWebGameSource(parsed.data.code);
    if (!fixed) return { ok: false, error: `The game code is not valid JavaScript (${syntaxErrorOf(parsed.data.code)}). Check for unbalanced braces, stray commas between functions and truncated code. Write plain top-level functions, not an object of methods.` };
    parsed.data.code = fixed;
  }

  const scan = scanGeneratedCode(parsed.data.code);
  if (!scan.ok) {
    const err = formatCodeScanError(scan.reason);
    reportGenAppError('moduleValidator.codeScan', new Error(scan.reason), {
      codeHead: parsed.data.code.slice(0, 800),
      isWebGame,
    });
    return { ok: false, error: err };
  }

  if (isWebGame && looksLikeWebGameNetworkCode(parsed.data.code) && !parsed.data.manifest.permissions.includes('network')) {
    const err = 'I giochi WebView che usano rete devono dichiarare il permesso "network" nel manifest.';
    reportGenAppError('moduleValidator.webGameNetworkPermission', new Error(err), {
      codeHead: parsed.data.code.slice(0, 800),
    });
    return { ok: false, error: err };
  }

  if (isWebGame && !uiHasWebGame) {
    // AI generated browser-style game code but forgot the webGame UI node.
    // Inject a webGame node so DynamicRenderer knows to skip Hermes and use WebView.
    const fixedUi = fixUiForWebGame(parsed.data.ui);
    return { ok: true, module: { ...parsed.data, ui: fixedUi } };
  }

  if (!isWebGame) {
    // Cross-valida: ogni action dichiarata nei button deve esistere nel codice compilato.
    const compileResult = tryCompileModuleActions(parsed.data.code);
    if (!compileResult.ok) {
      reportGenAppError('moduleValidator.compile', new Error(compileResult.error), {
        codeHead: parsed.data.code.slice(0, 800),
      });
      return { ok: false, error: compileResult.error };
    }
    parsed.data.code = compileResult.source;
    connectLooseActions(parsed.data.ui, Object.keys(compileResult.actions));
    fixFieldNamesInInput(parsed.data.ui, compileResult.source);
    const uiActions = collectActions(parsed.data.ui);
    const missing = uiActions.filter((a) => !(a in compileResult.actions));
    if (missing.length > 0) {
      const err = `The UI calls actions that the code does not define: ${missing.join(', ')}. The code defines: ${Object.keys(compileResult.actions).join(', ')}. Use exactly the same names in both, and define every action the UI calls.`;
      reportGenAppError('moduleValidator.actionMismatch', new Error(err), {
        uiActions,
        compiledActions: Object.keys(compileResult.actions),
      });
      return { ok: false, error: err };
    }
  }

  return { ok: true, module: parsed.data };
}

export function validateJsonString(json: string): ValidateResult {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch (e) {
    const msg = `JSON non valido: ${(e as Error).message}`;
    reportGenAppError('moduleValidator.jsonString', e, { jsonHead: json.slice(0, 400) });
    return { ok: false, error: msg };
  }
  return validateGeneratedModule(data);
}

export function toStoredModule(payload: GeneratedModulePayload, prompt?: string): StoredModule {
  return {
    id: payload.manifest.id,
    name: payload.manifest.name,
    version: payload.manifest.version,
    manifest: payload.manifest,
    ui: payload.ui,
    code: payload.code,
    createdAt: new Date().toISOString(),
    permissions: payload.manifest.permissions,
    ...(prompt ? { prompt } : {}),
  };
}
