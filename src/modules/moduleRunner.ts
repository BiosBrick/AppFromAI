import type { MotherApi } from '../capabilities/types';
import { reportGenAppError } from '../debug/genAppDebug';
import { scanGeneratedCode } from '../security/codeScanner';

const DEFAULT_TIMEOUT_MS = 8_000;
/** Limite assoluto: vale anche mentre una capability nativa (fotocamera, QR, GPS…) attende l'utente. */
const MAX_ACTION_MS = 5 * 60_000;

/**
 * Globali dell'host oscurate nello scope del modulo: rete, processo e valutazione dinamica
 * passano solo da `api`, così i permessi non sono aggirabili chiamando direttamente fetch().
 */
const SHADOWED_GLOBALS = [
  'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'globalThis', 'global', 'window', 'self',
  'process', 'require', 'Function', 'navigator', 'document', 'nativeModuleProxy', '__turboModuleProxy',
  'nativeFabricUIManager', '__fbBatchedBridge', 'expo', 'HermesInternal',
  // Non può aggiornare lo schermo e resterebbe attivo dopo la chiusura dell'app: esiste il componente timer.
  'setInterval',
];

/** Pulisce il sorgente del modulo prima di compilarlo. */
export function sanitizeModuleCodeSource(code: string): string {
  return code
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u200B/g, '')
    // Rimuove link Markdown che i modelli inseriscono nel code: [state.x](http://...) \u2192 state.x
    // Senza questo strip, stripJsComments elimina la parte dopo // rendendo il codice invalido.
    .replace(/\[([^\]\n]+)\]\(https?:\/\/[^)\n]+\)/g, '$1')
    .trim();
}

/**
 * Rimuove commenti JS (// e /* *\/) dal codice preservando le stringhe.
 * Questo è fondamentale: commenti con caratteri non-ASCII (es. italiano) possono
 * causare `invalid expression` in Hermes new Function.
 */
function stripJsComments(code: string): string {
  let result = '';
  let i = 0;
  let inStr = false;
  let strChar = '';
  let escaped = false;

  while (i < code.length) {
    const c = code[i];
    const next = i + 1 < code.length ? code[i + 1] : '';

    if (escaped) { result += c; escaped = false; i++; continue; }

    if (inStr) {
      result += c;
      if (c === '\\') escaped = true;
      else if (c === strChar) inStr = false;
      i++;
      continue;
    }

    if (c === '"' || c === "'" || c === '`') {
      inStr = true; strChar = c;
      result += c; i++;
      continue;
    }

    if (c === '/' && next === '/') {
      while (i < code.length && code[i] !== '\n' && code[i] !== '\r') i++;
      continue;
    }

    if (c === '/' && next === '*') {
      i += 2;
      while (i < code.length && !(code[i] === '*' && code[i + 1] === '/')) i++;
      if (i < code.length) i += 2;
      continue;
    }

    result += c;
    i++;
  }

  return result;
}

/**
 * Trasforma la sintassi shorthand async dei metodi in forma esplicita.
 * Hermes new Function può avere problemi con `async name(args) {` dentro object literal.
 * `async clear(api, input, state) {` → `clear: async function(api, input, state) {`
 */
function normalizeAsyncMethods(code: string): string {
  return code.replace(/\basync (?!function\b)(\w+)\s*\(/g, '$1: async function(');
}

/**
 * Hermes non accetta TypeScript. Rimuove annotazioni di tipo sicure,
 * evitando di toccare valori JS validi come `null`, `undefined`, `void 0`.
 */
function stripTypescriptNoiseFromJs(code: string): string {
  let s = code;

  const typePatterns: RegExp[] = [
    /:\s*MotherApi\b/g,
    /:\s*ModuleAction\b/g,
    /:\s*CompiledActions\b/g,
    /:\s*any\b/g,
    /:\s*unknown\b/g,
    /:\s*object\b/g,
    /:\s*Record\s*<\s*string\s*,\s*unknown\s*>/g,
    /:\s*Record\s*<\s*string\s*,\s*any\s*>/g,
    /:\s*Record\s*<\s*string\s*,\s*string\s*>/g,
    /:\s*Promise\s*<\s*[^>]+\s*>/g,
    /:\s*React\.\w+/g,
  ];

  for (const re of typePatterns) {
    s = s.replace(re, '');
  }

  // Rimuove `: string|number|boolean` solo nel contesto di parametri di funzione
  // (preceduti da `(` o `,`), non in object literals dove sarebbero valori JS.
  s = s.replace(/([,(]\s*\w+)\s*:\s*(string|number|boolean)\b/g, '$1');

  // Rimuove return type annotation su metodi/funzioni: `method(...): void {` → `method(...) {`
  s = s.replace(/\)\s*:\s*(void|string|number|boolean)\s*\{/g, ') {');
  s = s.replace(/\)\s*:\s*Promise\s*<\s*[^>]+\s*>\s*\{/g, ') {');

  s = s.replace(/\s+as\s+const\b/g, '');
  s = s.replace(/\s+as\s+[\w.$\[\]<>|&]+\b/g, '');

  return s;
}

/** Decodifica un livello se la AI ha wrappato il code come stringa JSON. */
function unwrapJsonEncodedCodeString(code: string): string {
  const t = code.trim();
  if (
    (t.startsWith('"') && t.endsWith('"')) ||
    (t.startsWith("'") && t.endsWith("'"))
  ) {
    try {
      const inner = JSON.parse(t) as unknown;
      if (typeof inner === 'string' && inner !== t) {
        return unwrapJsonEncodedCodeString(inner);
      }
    } catch {
      /* ignora */
    }
  }
  return code;
}

/**
 * Conta le graffe aperte non chiuse nel sorgente JS,
 * ignorando stringhe e commenti.
 */
function countUnclosedBraces(code: string): number {
  let depth = 0;
  let inStr = false;
  let inLineComment = false;
  let inBlockComment = false;
  let strChar = '';
  let escaped = false;

  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    const next = i + 1 < code.length ? code[i + 1] : '';

    if (escaped) {
      escaped = false;
      continue;
    }
    if (inLineComment) {
      if (c === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (c === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inStr) {
      if (c === '\\') {
        escaped = true;
        continue;
      }
      if (c === strChar) inStr = false;
      continue;
    }

    if (c === '/' && next === '/') { inLineComment = true; continue; }
    if (c === '/' && next === '*') { inBlockComment = true; continue; }
    if (c === '"' || c === "'" || c === '`') {
      inStr = true;
      strChar = c;
      continue;
    }

    if (c === '{') depth++;
    if (c === '}') depth--;
  }

  return depth;
}

/** Toglie gli escape JSON rimasti fuori dalle stringhe: `\\n` tra due istruzioni è un a capo scritto due volte. */
function unescapeOutsideStrings(code: string): string {
  let out = '';
  let quote = '';
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    const next = code[i + 1];
    if (c === '\\' && next !== undefined) {
      if (quote) out += c + next;
      else out += next === 'n' || next === 'r' ? '\n' : next === 't' ? ' ' : next;
      i++;
      continue;
    }
    if (quote) {
      if (c === quote) quote = '';
    } else if (c === '"' || c === "'" || c === '`') quote = c;
    out += c;
  }
  return out;
}

/** 'Qual è la capitale dell'Australia?': un apice tra due lettere, dentro una stringa, è un apostrofo. */
function escapeApostrophes(code: string): string {
  let out = '';
  let quote = '';
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (quote && c === '\\') {
      out += c + (code[++i] ?? '');
      continue;
    }
    // Anche raddoppiato, come si fa in SQL: 'l''ultima'.
    const end = code[i + 1] === "'" ? i + 1 : i;
    if (quote === "'" && c === "'" && /[A-Za-zÀ-ÿ]/.test(code[i - 1] ?? '') && /[A-Za-zÀ-ÿ]/.test(code[end + 1] ?? '')) {
      i = end;
      out += "\\'";
      continue;
    }
    if (quote) {
      if (c === quote || (c === '\n' && quote !== '`')) quote = '';
    } else if (c === '"' || c === "'" || c === '`') quote = c;
    out += c;
  }
  return out;
}

/** Riscrive la fine del codice (`}};` + `}`) con le chiusure che servono davvero, nell'ordine giusto. */
function rebuildEnding(code: string): string {
  const body = code.replace(/[\s;})\]]+$/, '');
  const open: string[] = [];
  let quote = '';
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote || (c === '\n' && quote !== '`')) quote = '';
    } else if (c === '"' || c === "'" || c === '`') quote = c;
    else if (c === '{') open.push('}');
    else if (c === '(') open.push(')');
    else if (c === '[') open.push(']');
    else if (c === '}' || c === ')' || c === ']') open.pop();
  }
  return quote ? code : `${body}${open.reverse().join('\n')};`;
}

/** Aggiunge `async` alle funzioni che usano `await` senza dichiararlo. */
function addMissingAsync(code: string): string {
  const head = /(\basync\s+)?(\bfunction\b\s*\w*\s*\([^)]*\)\s*\{|(?<![\w.])(?!(?:if|for|while|switch|catch|function)\b)\w+\s*\([^()]*\)\s*\{|\([^()]*\)\s*=>\s*\{)/g;
  const opens: number[] = [];
  for (const m of code.matchAll(head)) {
    if (m[1]) continue;
    let depth = 0;
    let end = m.index + m[0].length - 1;
    for (; end < code.length; end++) {
      if (code[end] === '{') depth++;
      else if (code[end] === '}' && --depth === 0) break;
    }
    // L'await di una funzione interna già async non riguarda questa.
    const body = code.slice(m.index + m[0].length, end).replace(/\basync\b[^{]*\{[^{}]*\}/g, '');
    if (/\bawait\b/.test(body)) opens.push(m.index);
  }
  let out = code;
  for (const at of opens.reverse()) out = `${out.slice(0, at)}async ${out.slice(at)}`;
  return out;
}

/** Passaggio finale prima di `new Function`. */
export function finalizeModuleCodeForVm(code: string): string {
  let s = sanitizeModuleCodeSource(code);
  s = unwrapJsonEncodedCodeString(s);
  s = stripTypescriptNoiseFromJs(s);
  s = stripJsComments(s);
  s = normalizeAsyncMethods(s);
  return sanitizeModuleCodeSource(s);
}

/**
 * Genera candidati da provare in compilazione.
 * Usa il conteggio reale delle graffe per aggiungere esattamente le chiusure mancanti.
 */
function buildModuleCodeCandidates(raw: string): string[] {
  const original = unwrapJsonEncodedCodeString(raw.replace(/^\uFEFF/, '')).trim();
  const c = finalizeModuleCodeForVm(raw);
  const add = (arr: string[], s: string) => {
    const t = s.trim();
    if (t && !arr.includes(t)) arr.push(t);
  };

  const needsExportWrapper =
    !/module\s*\.\s*exports/.test(c) && /^\s*\{/.test(c) && /\bactions\s*:/.test(c);

  const bases = needsExportWrapper
    ? [`module.exports = ${c}`, `module.exports = ${c};`, c]
    : [c];

  // Prima il sorgente intatto: le riparazioni testuali possono alterare stringhe valide
  // (apostrofi tipografici, "save as pdf"…), quindi servono solo se l'originale non compila.
  const out: string[] = [];
  add(out, original);
  for (const b of bases) {
    add(out, b);
    if (!b.trim().endsWith(';')) add(out, `${b};`);

    const missing = countUnclosedBraces(b);
    if (missing > 0) {
      // Strip trailing `;` before inserting closers so `};` becomes `}};` not `};}`.
      const endsWithSemi = /;\s*$/.test(b);
      const stem = endsWithSemi ? b.replace(/;\s*$/, '') : b;
      for (let n = missing; n <= Math.min(missing + 3, 8); n++) {
        const closers = '}'.repeat(n);
        add(out, `${stem}${closers}`);
        add(out, `${stem}${closers};`);
      }
    } else if (missing < 0) {
      // Graffe di chiusura in eccesso in coda (errore frequente nei modelli): prova a toglierne qualcuna.
      const withoutSemi = b.trimEnd().replace(/;\s*$/, '');
      for (let k = -missing; k <= Math.min(-missing + 4, 10); k++) {
        let stem = withoutSemi;
        for (let i = 0; i < k; i++) {
          if (!/\}\s*$/.test(stem)) break;
          stem = stem.replace(/\}\s*$/, '').trimEnd();
        }
        add(out, stem);
        add(out, `${stem};`);
      }
    }
  }

  return out.slice(0, 32);
}

export type CompiledActions = Record<
  string,
  (api: MotherApi, input: Record<string, unknown>, state: Record<string, unknown>) => Promise<unknown>
>;

function assertSerializable(value: unknown): void {
  try {
    JSON.stringify(value);
  } catch (e) {
    throw new Error(`Valore di ritorno non serializzabile: ${(e as Error).message}`);
  }
}

export function compileModuleActions(codeClean: string): CompiledActions {
  const scan = scanGeneratedCode(codeClean);
  if (!scan.ok) {
    throw new Error(scan.reason);
  }

  // Le funzioni di supporto usano spesso `api` senza riceverlo: vale quello dell'action in corso.
  let current: MotherApi | undefined;
  let currentState: Record<string, unknown> = {};
  const sharedApi = new Proxy({}, { get: (_, key) => current?.[key as keyof MotherApi] });
  const module: { exports?: unknown } = {};
  module.exports = {};
  let factory: (m: { exports?: unknown }, e: unknown, api: unknown) => void;
  try {
    const compiled = new Function(
      'module',
      'exports',
      'api',
      ...SHADOWED_GLOBALS,
      `return (function(module, exports){\n${codeClean}\n})(module, exports);`
    );
    factory = (m, e, api) => compiled(m, e, api);
  } catch (e) {
    const err = e as Error;
    const msg = err.message || String(e);
    throw new Error(describeSyntaxError(msg, codeClean));
  }
  try {
    factory(module, module.exports, sharedApi);
  } catch (e) {
    const err = e as Error;
    throw new Error(
      `Esecuzione iniziale del modulo fallita: ${err.message}. Spesso manca una graffa o c'è una virgola di troppo.`
    );
  }

  const root = module.exports as { actions?: CompiledActions };
  const actions = root?.actions;

  if (!actions || typeof actions !== 'object') {
    throw new Error('Il modulo deve definire actions (module.exports = { actions: { ... } }).');
  }

  for (const key of Object.keys(actions)) {
    const fn = actions[key];
    if (typeof fn !== 'function') {
      throw new Error(`Action "${key}" non è una funzione`);
    }
    actions[key] = function (this: unknown, api, input, state) {
      current = api ?? current;
      // Chiamata da un'altra action senza parametri: valgono quelli in corso.
      currentState = state ?? currentState;
      return fn.call(this, current as MotherApi, input ?? {}, currentState);
    } as typeof fn;
  }

  return actions;
}

export type CompileModuleResult =
  | { ok: true; actions: CompiledActions; source: string }
  | { ok: false; error: string };

function formatRuntimeActionError(e: unknown): Error {
  const err = e as Error;
  const msg = err.message || String(e);
  const missingProp = msg.match(/Property '([^']+)' doesn't exist/);
  if (missingProp) {
    return new Error(
      `Variabile non dichiarata nel codice del modulo: "${missingProp[1]}". ` +
        'Di solito succede quando il modello usa una variabile prima di crearla, oppure dichiara const/let dentro un if e poi la usa fuori. Rigenera il modulo.'
    );
  }
  return err instanceof Error ? err : new Error(msg);
}

/** Come compileModuleActions ma non lancia: per UI (DynamicRenderer). */
/** `const x` dichiarata due volte nella stessa funzione: con `var` la seconda riusa la prima, com'era inteso. */
function mergeDuplicateDeclarations(code: string, message: string): string | undefined {
  const name = message.match(/Identifier '([\w$]+)'.*already/)?.[1];
  return name && code.replace(new RegExp(`\\b(?:const|let)(\\s+${name.replace(/\$/g, '\\$&')}\\s*=)`, 'g'), 'var$1');
}

/** Spiega al modello l'errore di sintassi con le righe coinvolte: il solo messaggio del motore non gli basta. */
function describeSyntaxError(message: string, code: string): string {
  const word = message.match(/'([\w$]{2,})'/)?.[1];
  const lines = word ? code.split('\n').filter((l) => new RegExp(`\\b${word}\\b`).test(l)).slice(0, 3) : [];
  const where = lines.length > 0 ? ` Look at: ${lines.map((l) => l.trim().slice(0, 140)).join(' | ')}.` : '';
  const why = /await/.test(message)
    ? 'Every function that uses await must be async.'
    : 'Declare helpers and starting values before module.exports, put all the rest inside actions, and end the code with "} };" and nothing after it.';
  return `The code is not valid JavaScript: ${message}.${where} ${why}`;
}

/** Codice scritto tutto su una riga: un commento // annullerebbe le istruzioni che lo seguono. */
function splitInlineComments(code: string): string {
  const lines = code.split('\n').length;
  if (!code.includes('//') || code.length / lines < 300) return code;
  return code.replace(/(^|[\s;{}])\/\/[^\n]*?(?=\s(?:(?:const|let|var)\s+[\w{[][^=\n]*=|await\s+[\w.]+\(|return\s*[{([\w'"][^\n]*;|(?:if|for)\s*\(|async\s+\w+\s*\(|function\s+\w+\s*\(|module\.exports))/g, '$1\n');
}

export function tryCompileModuleActions(source: string): CompileModuleResult {
  const code = splitInlineComments(source);
  const candidates = buildModuleCodeCandidates(code);
  const errors: string[] = [];
  if (/\\[nrt"]/.test(candidates[0])) candidates.push(unescapeOutsideStrings(candidates[0]));
  // Un codice può avere più difetti insieme: ogni riparazione parte dal risultato di quella prima.
  for (const repair of [addMissingAsync, escapeApostrophes, rebuildEnding]) {
    candidates.push(repair(candidates[candidates.length - 1]));
  }
  for (const candidate of candidates) {
    try {
      return { ok: true, actions: compileModuleActions(candidate), source: candidate };
    } catch (e) {
      const message = (e as Error).message;
      errors.push(message);
      const merged = candidates.length < 16 ? mergeDuplicateDeclarations(candidate, message) : undefined;
      if (merged && merged !== candidate) candidates.push(merged);
    }
  }
  const base = errors[0] ?? 'Compilazione fallita';
  const finalized = finalizeModuleCodeForVm(code);
  const unclosed = countUnclosedBraces(finalized);
  const hint =
    unclosed > 0
      ? ` There are ${unclosed} unclosed braces.`
      : '';
  reportGenAppError('moduleCompile.failed', new Error(base + hint), {
    attempts: candidates.length,
    allMessages: errors,
    unclosedBraces: unclosed,
    originalCodeLength: code.length,
    finalizedHead: finalized.slice(0, 1800),
    finalizedTail: finalized.slice(Math.max(0, finalized.length - 600)),
  });
  return { ok: false, error: base + hint };
}

/**
 * Avvolge l'API contando le chiamate native in corso: il tempo che l'utente passa
 * davanti alla fotocamera o a un dialogo di sistema non deve far scadere l'action.
 */
function trackPendingCalls(api: MotherApi, onChange: (delta: 1 | -1) => void): MotherApi {
  const wrapFn = (fn: (...args: unknown[]) => unknown) => (...args: unknown[]) => {
    const result = fn(...args);
    if (result && typeof (result as Promise<unknown>).then === 'function') {
      onChange(1);
      return (result as Promise<unknown>).then(
        (v) => { onChange(-1); return v; },
        (e) => { onChange(-1); throw e; }
      );
    }
    return result;
  };
  const wrapNamespace = (ns: Record<string, unknown>) => {
    const target: Record<string, unknown> =
      typeof ns === 'function'
        ? (wrapFn(ns as (...a: unknown[]) => unknown) as unknown as Record<string, unknown>)
        : {};
    for (const key of Object.keys(ns)) {
      const v = ns[key];
      target[key] = typeof v === 'function' ? wrapFn(v as (...a: unknown[]) => unknown) : v;
    }
    return target;
  };
  const out: Record<string, unknown> = {};
  for (const [key, ns] of Object.entries(api)) {
    out[key] = wrapNamespace(ns as unknown as Record<string, unknown>);
  }
  return out as unknown as MotherApi;
}

export async function runAction(
  actions: CompiledActions,
  name: string,
  api: MotherApi,
  input: Record<string, unknown>,
  state: Record<string, unknown>,
  options?: { timeoutMs?: number; silent?: boolean }
): Promise<Record<string, unknown>> {
  const fn = actions[name];
  if (!fn) {
    throw new Error(`Action sconosciuta: ${name}`);
  }

  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let pending = 0;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let hardTimer: ReturnType<typeof setTimeout> | undefined;
  let settled = false;
  let onTimeout: (ms: number) => void = () => {};

  const armIdle = () => {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = undefined;
    if (!settled && pending === 0) idleTimer = setTimeout(() => onTimeout(timeoutMs), timeoutMs);
  };

  const tracked = trackPendingCalls(api, (delta) => {
    pending += delta;
    armIdle();
  });

  const run = async () => {
    // Copia dello stato: un'action che lo muta non deve toccare quello dell'host.
    const draft = { ...state };
    // `this.altra()` e `this.actions.altra()` sono modi comuni di riusare un'altra action.
    const self = Object.assign({ actions }, actions);
    // Chi legge input.nome intendendo il campo "nome" lo trova comunque: lo stato fa da riserva.
    const received = Object.assign(Object.create(state) as Record<string, unknown>, input);
    const result = await fn.call(self, tracked, received, draft);
    if (result !== undefined && result !== null && (typeof result !== 'object' || Array.isArray(result))) {
      throw new Error('Ogni action deve restituire un oggetto o null/undefined');
    }
    // Molti modelli scrivono `state.x = valore` invece di restituirlo: l'intenzione è chiara, vale lo stesso.
    const obj: Record<string, unknown> = {};
    for (const key of Object.keys(draft)) if (draft[key] !== state[key]) obj[key] = draft[key];
    Object.assign(obj, result);
    assertSerializable(obj);
    return obj;
  };

  try {
    return await Promise.race([
      run(),
      new Promise<never>((_, reject) => {
        onTimeout = (ms) => reject(new Error(`Timeout azione (${ms}ms)`));
        armIdle();
        hardTimer = setTimeout(() => onTimeout(MAX_ACTION_MS), MAX_ACTION_MS);
      }),
    ]);
  } catch (e) {
    const formatted = formatRuntimeActionError(e);
    if (!options?.silent) {
      reportGenAppError('moduleRunner.runAction', formatted, { action: name, originalMessage: (e as Error)?.message });
    }
    throw formatted;
  } finally {
    settled = true;
    if (idleTimer) clearTimeout(idleTimer);
    if (hardTimer) clearTimeout(hardTimer);
  }
}
