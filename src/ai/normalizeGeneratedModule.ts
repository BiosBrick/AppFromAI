import { z } from 'zod';
import { SPEC_MARK } from '../blocks/mark';
import { MOTHER_ALLOWED_PERMISSIONS, type MotherPermission } from '../types/generatedModule';

function slugManifestId(raw: string): string {
  let s = raw
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!s) s = 'modulo';
  if (!/^[a-z0-9]/.test(s)) s = `m-${s}`;
  return s;
}

function semverish(v: unknown): string {
  if (typeof v !== 'string') return '1.0.0';
  const s = v.trim();
  if (/^\d+\.\d+\.\d+/.test(s)) return s;
  const parts = s.split('.').filter((p) => p.length > 0);
  if (parts.length === 1) return `${parts[0]}.0.0`;
  if (parts.length === 2) return `${parts[0]}.${parts[1]}.0`;
  return `${parts[0]}.${parts[1]}.${parts[2]}`;
}

function filterPermissions(p: unknown): string[] {
  if (!Array.isArray(p)) return [];
  const allowed = new Set<string>(MOTHER_ALLOWED_PERMISSIONS as unknown as string[]);
  return p.filter((x): x is string => typeof x === 'string' && allowed.has(x));
}

const PERMISSION_USAGE: [MotherPermission, RegExp][] = [
  ['camera', /\bapi\s*\.\s*camera\b/],
  ['audioRecorder', /\bapi\s*\.\s*audio(Recorder|Player)\b/],
  ['qrScanner', /\bapi\s*\.\s*qrScanner\b/],
  ['torch', /\bapi\s*\.\s*torch\b/],
  ['location', /\bapi\s*\.\s*location\b/],
  ['sensors', /\bapi\s*\.\s*sensors\b/],
  ['linking', /\bapi\s*\.\s*linking\b/],
  ['storage', /\bapi\s*\.\s*(storage|files)\b/],
  ['network', /\bapi\s*\.\s*network\b/],
  ['notifications', /\bapi\s*\.\s*notifications\b/],
];

/** Il modello dimentica spesso un permesso nel manifest: lo si ricava dal codice, e l'utente lo approva comunque. */
function inferPermissions(code: string): MotherPermission[] {
  return PERMISSION_USAGE.filter(([, re]) => re.test(code)).map(([p]) => p);
}

function mentions(code: string, permission: string): boolean {
  if (permission === 'network') return /\b(network|fetch|XMLHttpRequest|WebSocket|https?:)/.test(code);
  if (permission === 'storage') return true;
  return new RegExp(permission === 'audioRecorder' ? 'audio(Recorder|Player)' : permission).test(code);
}

function normalizeKeyboardType(
  v: unknown
): 'default' | 'numeric' | 'decimal-pad' | undefined {
  if (v == null || v === '') return undefined;
  const s = String(v).toLowerCase().replace(/_/g, '-');
  if (s === 'numeric' || s === 'number' || s === 'numbers-and-punctuation') return 'numeric';
  if (s === 'decimal-pad' || s === 'decimal') return 'decimal-pad';
  if (s === 'default') return 'default';
  return undefined;
}

function normalizeVariant(v: unknown): 'primary' | 'secondary' | 'danger' | 'ghost' | undefined {
  if (typeof v !== 'string') return undefined;
  const s = v.toLowerCase();
  if (s === 'primary' || s === 'secondary' || s === 'danger' || s === 'ghost') return s;
  return undefined;
}

function canonComponentType(t: string): string {
  const x = t.trim().toLowerCase();
  if (x === 'audiorecorder') return 'audioRecorder';
  if (x === 'qrscanner') return 'qrScanner';
  if (x === 'gameview' || x === 'game-view') return 'gameView';
  if (x === 'ticker' || x === 'interval' || x === 'countdown') return 'timer';
  if (x === 'label' || x === 'paragraph' || x === 'p' || x === 'span' || x === 'title' || x === 'heading' || x === 'h1' || x === 'h2' || x === 'h3') return 'text';
  if (x === 'textfield' || x === 'textinput' || x === 'textbox' || x === 'field') return 'input';
  if (x === 'multilineinput' || x === 'multiline' || x === 'text-area') return 'textarea';
  if (x === 'img' || x === 'photo' || x === 'picture') return 'image';
  if (x === 'ul' || x === 'ol' || x === 'recycler' || x === 'flatlist') return 'list';
  if (x === 'panel' || x === 'section') return 'card';
  if (x === 'spacer') return 'spacer';
  if (x === 'separator' || x === 'hr') return 'divider';
  if (x === 'webgame' || x === 'web-game') return 'webGame';
  if (x === 'toggle' || x === 'checkbox') return 'switch';
  if (x === 'range') return 'slider';
  if (x === 'picker' || x === 'dropdown' || x === 'segmented' || x === 'segmentedcontrol' || x === 'radio' || x === 'chips') return 'select';
  if (x === 'progressbar' || x === 'progress-bar' || x === 'progressring' || x === 'gauge') return 'progress';
  if (x === 'graph' || x === 'barchart' || x === 'linechart' || x === 'piechart') return 'chart';
  if (x === 'metric' || x === 'kpi') return 'stat';
  if (x === 'hstack' || x === 'horizontal' || x === 'rowcontainer') return 'hstack';
  if (x === 'vstack' || x === 'vertical' || x === 'columncontainer') return 'vstack';
  if (x === 'row' || x === 'flexrow' || x === 'hrow') return 'hstack';
  if (x === 'column' || x === 'col' || x === 'flexcolumn' || x === 'stack') return 'vstack';
  if (x === 'container' || x === 'view' || x === 'group' || x === 'fragment' || x === 'div') return 'vstack';
  return x;
}

/**
 * Alcuni modelli mettono in components stringhe o valori spuri; Zod richiede solo oggetti nodo.
 */
function normalizeComponentsList(items: unknown, path: string): unknown[] {
  if (!Array.isArray(items)) return [];
  const out: unknown[] = [];
  for (let i = 0; i < items.length; i++) {
    const c = items[i];
    if (c == null || typeof c !== 'object' || Array.isArray(c)) continue;
    out.push(normalizeUiNode(c, `${path}[${out.length}]`));
  }
  return out;
}

const NUMERIC_KEYS = ['min', 'max', 'step', 'size', 'height', 'width', 'gap', 'padding'];

/** Converte "12" in 12 e scarta i valori opzionali di tipo sbagliato, invece di bocciare tutta l'app. */
function cleanLooseProps(n: Record<string, unknown>) {
  for (const k of Object.keys(n)) if (n[k] === null) delete n[k];
  for (const k of NUMERIC_KEYS) {
    if (n[k] == null || typeof n[k] === 'number') continue;
    const v = parseFloat(String(n[k]));
    if (Number.isFinite(v)) n[k] = v;
    else delete n[k];
  }
  for (const k of ['style', 'layout']) {
    if (n[k] == null) continue;
    if (typeof n[k] !== 'object' || Array.isArray(n[k])) { delete n[k]; continue; }
    const o = { ...(n[k] as Record<string, unknown>) };
    for (const key of Object.keys(o)) {
      const v = o[key];
      if (v === null) delete o[key];
      else if (key === 'fontWeight') {
        const w = String(v);
        if (/^([4-9]00|bold|normal)$/.test(w)) o[key] = w;
        else delete o[key];
      } else if (
        /^(fontSize|borderRadius|padding|borderWidth|opacity|flex|flexGrow|flexShrink|minWidth|margin\w+)$/.test(key) &&
        typeof v !== 'number'
      ) {
        const num = parseFloat(String(v));
        if (Number.isFinite(num)) o[key] = num;
        else delete o[key];
      }
    }
    if (o.textAlign != null && !['left', 'center', 'right'].includes(String(o.textAlign))) delete o.textAlign;
    n[k] = o;
  }
  if (n.visibleWhen != null && typeof n.visibleWhen !== 'string') delete n.visibleWhen;
}

function idFrom(n: Record<string, unknown>, fallback: string): string {
  return typeof n.id === 'string' && n.id ? n.id : String(n.bind ?? fallback);
}

function normalizeOptions(raw: unknown): { label: string; value: string }[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((o) => o != null)
    .map((o) => {
      if (typeof o !== 'object') return { label: String(o), value: String(o) };
      const r = o as Record<string, unknown>;
      const value = r.value ?? r.id ?? r.label ?? '';
      return { label: String(r.label ?? r.text ?? value), value: String(value) };
    });
}

function normalizeUiNode(node: unknown, path: string): unknown {
  if (node == null || typeof node !== 'object' || Array.isArray(node)) return node;
  const n = { ...(node as Record<string, unknown>) };
  cleanLooseProps(n);
  const rawType = n.type;
  const rawTypeKey = typeof rawType === 'string' ? rawType.trim().toLowerCase() : '';
  let type = typeof rawType === 'string' ? canonComponentType(rawType) : '';
  const isGameCanvasAlias =
    ['canvas', 'game', 'gamecanvas', 'game-canvas', 'playfield'].includes(rawTypeKey) &&
    (!Array.isArray(n.components) || n.tickAction != null || n.onTapAction != null);
  if (isGameCanvasAlias) {
    type = 'gameView';
  }
  if (type === 'hstack') {
    type = 'box';
    n.type = 'box';
    n.direction = 'row';
  } else if (type === 'vstack') {
    type = 'box';
    n.type = 'box';
    n.direction = 'column';
  } else {
    n.type = type;
  }

  if (type === 'navigator') {
    // Normalizza ogni schermata e i suoi componenti.
    if (n.screens && typeof n.screens === 'object' && !Array.isArray(n.screens)) {
      const screens: Record<string, unknown> = {};
      for (const [key, screenVal] of Object.entries(n.screens as Record<string, unknown>)) {
        if (screenVal && typeof screenVal === 'object' && !Array.isArray(screenVal)) {
          const s = { ...(screenVal as Record<string, unknown>) };
          s.type = 'screen';
          if (typeof s.title !== 'string') s.title = key;
          s.components = normalizeComponentsList(
            s.components,
            `${path}.screens.${key}.components`
          );
          if (typeof s.onFocus !== 'string' && typeof s.onLoad === 'string') s.onFocus = s.onLoad;
          // Preserva onFocus solo se è una stringa valida.
          if (typeof s.onFocus !== 'string' || !s.onFocus) delete s.onFocus;
          screens[key] = s;
        }
      }
      n.screens = screens;
    }
    if (typeof n.initialScreen !== 'string' || !n.initialScreen) {
      const firstKey = n.screens && typeof n.screens === 'object'
        ? Object.keys(n.screens as object)[0] ?? 'home'
        : 'home';
      n.initialScreen = firstKey;
    }
    return n;
  }

  if (type === 'screen') {
    if (typeof n.title !== 'string') n.title = 'Modulo';
    if (typeof n.onFocus !== 'string' && typeof n.onLoad === 'string') n.onFocus = n.onLoad;
    if (typeof n.onFocus !== 'string' || !n.onFocus) delete n.onFocus;
    n.components = normalizeComponentsList(n.components, `${path}.components`);
    return n;
  }

  if (type === 'spacer') {
    const height = typeof n.height === 'number' ? n.height : 12;
    return { type: 'box', direction: 'column', components: [], layout: { height } };
  }

  if (type === 'card') {
    n.components = normalizeComponentsList(n.components, `${path}.components`);
    return n;
  }

  if (type === 'box') {
    const d = n.direction;
    n.direction = d === 'row' || d === 'column' ? d : 'column';
    n.components = normalizeComponentsList(n.components, `${path}.components`);
    return n;
  }

  if (type === 'button') {
    // "action": "navigate" con la schermata in actionInput, o "action": "__back": l'intenzione è una sola.
    if (typeof n.navigate !== 'string' && typeof n.action === 'string') {
      const input = (n.actionInput ?? n.input ?? {}) as Record<string, unknown>;
      const target = input.target ?? input.screen ?? input.to ?? input.name;
      if (n.action === '__back') n.navigate = '__back';
      else if (/^(navigate|navigateTo|goTo|openScreen)$/.test(n.action) && typeof target === 'string') n.navigate = target;
      if (n.navigate) { delete n.action; delete n.actionInput; delete n.input; }
    }
    const hasNavigate = typeof n.navigate === 'string' && !!n.navigate;
    // I bottoni navigate non richiedono action: non aggiungere 'onPress' di default.
    if (!hasNavigate && (typeof n.action !== 'string' || !n.action)) n.action = 'onPress';
    if (typeof n.text !== 'string') n.text = 'OK';
    if (typeof n.id !== 'string' || !n.id) {
      const idBase =
        typeof n.action === 'string' && n.action
          ? n.action
          : typeof n.navigate === 'string' && n.navigate
          ? `nav-${n.navigate}`
          : 'btn';
      n.id = `btn-${idBase.replace(/[^a-z0-9-]/gi, '-')}`;
    }
    if (n.actionInput == null && n.input != null && typeof n.input === 'object' && !Array.isArray(n.input)) {
      n.actionInput = n.input;
    }
    delete n.input;
    const v = normalizeVariant(n.variant);
    if (v) n.variant = v;
    else delete n.variant;
    return n;
  }

  if (type === 'input' || type === 'textarea') {
    if (typeof n.bind !== 'string' || !n.bind) n.bind = 'field';
    if (typeof n.id !== 'string' || !n.id) n.id = String(n.bind).replace(/[^a-z0-9-]/gi, '-') || 'field';
    const kt = normalizeKeyboardType(n.keyboardType);
    if (kt) n.keyboardType = kt;
    else delete n.keyboardType;
    return n;
  }

  if (type === 'switch' || type === 'slider' || type === 'select') {
    if (typeof n.bind !== 'string' || !n.bind) n.bind = idFrom({ id: n.id }, 'value');
    n.id = idFrom(n, type);
    if (typeof n.label !== 'string') {
      if (typeof n.text === 'string') n.label = n.text;
      else delete n.label;
    }
    if (typeof n.action !== 'string' || !n.action) {
      if (typeof n.onChange === 'string' && n.onChange) n.action = n.onChange;
      else delete n.action;
    }
    if (type === 'slider' && !(Number(n.step) > 0)) delete n.step;
    if (type === 'select') n.options = normalizeOptions(n.options ?? n.items);
    return n;
  }

  if (type === 'progress' || type === 'chart' || type === 'stat') {
    if (typeof n.bind !== 'string' || !n.bind) n.bind = idFrom({ id: n.id }, 'value');
    if (type === 'stat' && typeof n.label !== 'string') n.label = typeof n.text === 'string' ? n.text : '';
    if (type === 'progress') {
      if (/ring|gauge/.test(rawTypeKey) || n.variant === 'circle' || n.variant === 'circular') n.variant = 'ring';
      if (n.variant !== 'ring' && n.variant !== 'bar') delete n.variant;
    }
    if (type === 'chart') {
      const kind = String(n.kind ?? n.chartType ?? rawTypeKey).toLowerCase();
      n.kind = /line|area/.test(kind) ? 'line' : /donut|pie|ring/.test(kind) ? 'donut' : 'bar';
    }
    return n;
  }

  if (type === 'icon') {
    n.name = String(n.name ?? n.icon ?? 'ellipse');
    return n;
  }

  if (type === 'divider') return n;

  if (type === 'webGame') {
    // Dimensioni assurde romperebbero il canvas: fuori scala si torna al formato standard.
    const okSize = (v: unknown) => typeof v === 'number' && v >= 120 && v <= 1400;
    if (!okSize(n.width) || !okSize(n.height)) { n.width = 360; n.height = 600; }
    return n;
  }

  if (type === 'list') {
    if (typeof n.bind !== 'string' || !n.bind) n.bind = 'items';
    return n;
  }

  if (type === 'image') {
    if (typeof n.bind !== 'string' || !n.bind) n.bind = 'imageUri';
    if (typeof n.height === 'string') {
      const h = parseFloat(n.height);
      if (!Number.isNaN(h)) n.height = h;
    }
    return n;
  }

  if (type === 'timer') {
    if (typeof n.tickAction !== 'string' || !n.tickAction) {
      const action = n.action ?? n.onTick ?? n.tick;
      n.tickAction = typeof action === 'string' && action ? action : 'onTimerTick';
    }
    const ms = Number(n.intervalMs ?? n.ms ?? n.tickMs ?? 1000);
    n.intervalMs = Number.isFinite(ms) ? Math.max(100, Math.round(ms)) : 1000;
    if (typeof n.id !== 'string' || !n.id) n.id = `timer-${String(n.tickAction).replace(/[^a-z0-9-]/gi, '-')}`;
    if (n.activeBind != null && (typeof n.activeBind !== 'string' || !n.activeBind)) delete n.activeBind;
    if (n.runImmediately != null) n.runImmediately = !!n.runImmediately;
    if (n.autoStart != null) n.autoStart = !!n.autoStart;
    delete n.action;
    delete n.onTick;
    delete n.tick;
    delete n.ms;
    delete n.tickMs;
    return n;
  }

  if (type === 'mirror') return n;

  if (type === 'text' || type === 'audioRecorder' || type === 'qrScanner') {
    if (type === 'text' && typeof n.text !== 'string') {
      if (typeof n.label === 'string') n.text = n.label;
      else if (typeof n.content === 'string') n.text = n.content;
      else if (typeof n.value === 'string') n.text = n.value;
      else n.text = typeof n.bind === 'string' ? undefined : '';
    }
    if (type === 'text') {
      if (/^(title|heading|h1|h2|h3)$/.test(rawTypeKey) && n.variant == null) n.variant = 'title';
      if (!['display', 'title', 'subtitle', 'body', 'caption'].includes(String(n.variant))) delete n.variant;
    }
    return n;
  }

  if (type === 'gamepad') {
    if (!Array.isArray(n.buttons)) n.buttons = [];
    n.buttons = (n.buttons as unknown[]).filter(
      (b): b is Record<string, unknown> => b != null && typeof b === 'object' && !Array.isArray(b)
    ).map((b) => ({
      ...b,
      id:     typeof b.id     === 'string' && b.id     ? b.id     : `btn-${Math.random().toString(36).slice(2, 6)}`,
      label:  typeof b.label  === 'string'             ? b.label  : '?',
      action: typeof b.action === 'string'             ? b.action : '',
      ...(b.hold != null ? { hold: !!b.hold } : {}),
      ...(b.holdMs != null ? { holdMs: Math.max(16, Number(b.holdMs) || 80) } : {}),
    }));
    const dir = String(n.direction ?? '');
    if (!['row', 'dpad', 'split'].includes(dir)) delete n.direction;
    if (n.buttonSize != null) {
      const sz = Number(n.buttonSize);
      n.buttonSize = Number.isFinite(sz) && sz > 0 ? Math.round(sz) : 64;
    }
    return n;
  }

  if (type === 'gameView') {
    if (typeof n.bind !== 'string' || !n.bind) n.bind = 'scene';
    if (n.tickMs != null) {
      const ms = Number(n.tickMs);
      n.tickMs = Number.isFinite(ms) && ms >= 16 ? Math.round(ms) : 50;
    }
    if (typeof n.tickAction !== 'string' || !n.tickAction) delete n.tickAction;
    if (typeof n.onTapAction !== 'string' || !n.onTapAction) delete n.onTapAction;
    return n;
  }

  if (Array.isArray(n.components)) {
    n.type = 'box';
    n.direction = 'column';
    n.components = normalizeComponentsList(n.components, `${path}.components`);
    return n;
  }

  return { type: 'text', text: typeof n.text === 'string' ? n.text : '' };
}

/** La radice UI deve essere { type: "screen", ... } o { type: "navigator", ... }. */
function normalizeUiRoot(ui: unknown): unknown {
  if (Array.isArray(ui)) {
    return { type: 'screen', title: 'Modulo', components: ui };
  }
  if (ui == null || typeof ui !== 'object') return ui;
  const o = ui as Record<string, unknown>;
  const t = typeof o.type === 'string' ? o.type.toLowerCase() : '';
  // Radici valide: screen e navigator — non avvolgere mai un navigator in uno screen.
  if (t === 'screen') return o;
  if (t === 'navigator') return o;
  if (Array.isArray(o.components)) {
    return {
      type: 'screen',
      title: typeof o.title === 'string' ? o.title : 'Modulo',
      components: o.components,
    };
  }
  return {
    type: 'screen',
    title: 'Modulo',
    components: [o],
  };
}

function unwrapModuleRoot(raw: Record<string, unknown>): Record<string, unknown> {
  if ('manifest' in raw && 'ui' in raw && 'code' in raw) return raw;
  for (const k of ['module', 'result', 'output', 'data', 'json', 'payload']) {
    const inner = raw[k];
    if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
      const o = inner as Record<string, unknown>;
      if ('manifest' in o && 'ui' in o && 'code' in o) return o;
    }
  }
  return raw;
}

/**
 * Adatta risposte LLM (Ollama, ecc.) allo schema atteso prima di Zod.
 */
export function normalizeGeneratedModuleRaw(raw: unknown): unknown {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return raw;
  let root = unwrapModuleRoot({ ...(raw as Record<string, unknown>) });

  const manifest = root.manifest;
  const ui = root.ui;
  let code = root.code;

  if (typeof code !== 'string') {
    if (code != null && typeof code === 'object') {
      code = JSON.stringify(code);
    } else if (code != null) {
      code = String(code);
    } else {
      code = 'module.exports = { actions: {} };';
    }
  }

  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return { ...root, code };
  }

  const m = { ...(manifest as Record<string, unknown>) };
  if (typeof m.id === 'string') m.id = slugManifestId(m.id);
  else if (m.id != null) m.id = slugManifestId(String(m.id));
  else m.id = 'modulo';

  if (typeof m.name !== 'string' || !m.name.trim()) m.name = 'Modulo generato';
  m.version = semverish(m.version);
  m.runtime = 'javascript';
  if (typeof m.entry !== 'string' || !m.entry) m.entry = 'logic.js';
  if (typeof m.ui !== 'string' || !m.ui) m.ui = 'ui.json';
  // Le app composte dai blocchi contengono il motore comune, che nomina ogni capacità: vale l'elenco del compilatore.
  // Nelle altre un permesso dichiarato ma mai nominato nel codice non serve, e non si chiede.
  const declared = filterPermissions(m.permissions);
  m.permissions = String(code).startsWith(SPEC_MARK) ? declared : [...new Set([...declared.filter((p) => mentions(code as string, p)), ...inferPermissions(code as string)])];
  if (typeof m.icon !== 'string') delete m.icon;
  if (typeof m.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(m.color)) delete m.color;

  const uiRoot = normalizeUiRoot(ui);
  const uiNorm = normalizeUiNode(uiRoot, 'ui');

  return {
    manifest: m,
    ui: uiNorm,
    code,
  };
}

export function formatZodError(err: z.ZodError): string {
  const lines = err.issues.slice(0, 8).map((i) => {
    const p = i.path.length ? i.path.map(String).join('.') : '(root)';
    return `${p}: ${i.message}`;
  });
  const more = err.issues.length > 8 ? ` … altri ${err.issues.length - 8} errori` : '';
  return lines.join('\n') + more;
}
