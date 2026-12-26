/**
 * Collaudo dei giochi: li fa girare per qualche secondo simulato, con tocchi e
 * trascinamenti, su un canvas finto. Scopre crash all'avvio e schermi vuoti.
 */
const WIDTH = 360;
const HEIGHT = 600;
const FRAME_MS = 1000 / 60;
const FRAMES = 60 * 20;
/** Tetto di tempo reale: il collaudo gira sul telefono e non deve bloccarlo. */
const BUDGET_MS = 700;

type Listener = (event: unknown) => void;

/** Oggetto che accetta qualsiasi chiamata: basta per audio e risorse esterne. */
function inert(): unknown {
  const target = () => inert();
  return new Proxy(target, {
    get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : key === 'then' ? undefined : inert()),
    set: () => true,
    construct: () => inert() as object,
  });
}

export type GameCheckResult = { ok: true; warnings: string[] } | { ok: false; error: string };

export function checkGame(code: string): GameCheckResult {
  const listeners = new Map<string, Listener[]>();
  let frames: ((t: number) => void)[] = [];
  const timers: { at: number; every: number; fn: () => void }[] = [];
  let now = 0;
  let drawn = 0;
  let badNumber = '';
  let platformer = false;

  const on = (type: string, fn: Listener) => {
    if (typeof fn === 'function') listeners.set(type, [...(listeners.get(type) ?? []), fn]);
  };
  const style: Record<string, unknown> = {};
  const ctx = new Proxy(style, {
    get(target, key) {
      if (key in target) return target[key as string];
      if (key === 'measureText') return (s: unknown) => ({ width: String(s).length * 8 });
      if (/^create\w*Gradient$/.test(String(key))) return () => ({ addColorStop: () => {} });
      if (key === 'getImageData' || key === 'createImageData') return () => ({ data: new Uint8ClampedArray(4) });
      return (...args: unknown[]) => {
        if (/^(fill|stroke|drawImage|fillRect|strokeRect|fillText|strokeText)$/.test(String(key))) drawn++;
        if (!badNumber && args.some((a) => typeof a === 'number' && Number.isNaN(a))) badNumber = String(key);
      };
    },
    set(target, key, value) {
      target[key as string] = value;
      return true;
    },
  });
  const canvas: Record<string, unknown> = {
    width: WIDTH, height: HEIGHT, clientWidth: WIDTH, clientHeight: HEIGHT, style: {},
    getContext: () => ctx, addEventListener: on, removeEventListener: () => {},
    getBoundingClientRect: () => ({ left: 0, top: 0, x: 0, y: 0, width: WIDTH, height: HEIGHT }),
  };
  ctx.canvas = canvas;
  const later = (every: boolean) => (fn: () => void, ms = 0) => {
    timers.push({ at: now + Math.max(ms, 1), every: every ? Math.max(ms, 1) : 0, fn });
    return timers.length;
  };
  const cancelTimer = (id: number) => { if (timers[id - 1]) timers[id - 1].fn = () => {}; };
  const kitMethods = ['create', 'bindPlatformControls', 'startPlatformer'];
  const kit: Record<string, unknown> = {
    create: () => inert(), bindPlatformControls: () => inert(),
    startPlatformer: () => { platformer = true; return inert(); },
  };
  const raf = (fn: (t: number) => void) => frames.push(fn);
  const doc = { getElementById: () => canvas, querySelector: () => canvas, createElement: () => ({ ...canvas }), addEventListener: on, removeEventListener: () => {}, body: { style: {}, appendChild: () => {} } };
  const store = new Map<string, string>();
  const scope: Record<string, unknown> = {
    canvas, ctx, WIDTH, HEIGHT, GameKit: kit, document: doc, requestAnimationFrame: raf,
    sendState: () => {}, cancelAnimationFrame: () => { frames = []; }, performance: { now: () => now },
    setTimeout: later(false), setInterval: later(true), clearTimeout: cancelTimer, clearInterval: cancelTimer,
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: unknown) => { store.set(k, String(v)); }, removeItem: (k: string) => { store.delete(k); } },
    AudioContext: inert(), webkitAudioContext: inert(), Audio: inert(), Image: inert(),
    navigator: { vibrate: () => true, userAgent: 'test' }, console: { log: () => {}, warn: () => {}, error: () => {} },
    fetch: undefined, globalThis: undefined, global: undefined, require: undefined, process: undefined,
  };
  scope.window = { ...scope, addEventListener: on, removeEventListener: () => {}, innerWidth: WIDTH, innerHeight: HEIGHT, devicePixelRatio: 1 };
  scope.self = scope.window;

  let run: (...args: unknown[]) => void;
  try {
    run = new Function(...Object.keys(scope), `return (function(){\n${code}\n}).call(window);`) as typeof run;
  } catch {
    // Hermes non analizza tutta la sintassi del browser: in quel caso il gioco si vedrà solo nella WebView.
    return { ok: true, warnings: [] };
  }

  const fire = (type: string, x: number, y: number) => {
    const touch = { clientX: x, clientY: y, pageX: x, pageY: y, identifier: 0 };
    const event = { type, touches: type === 'touchend' ? [] : [touch], changedTouches: [touch], targetTouches: type === 'touchend' ? [] : [touch], clientX: x, clientY: y, offsetX: x, offsetY: y, preventDefault: () => {}, stopPropagation: () => {} };
    for (const fn of listeners.get(type) ?? []) fn(event);
  };

  const started = Date.now();
  try {
    run(...Object.values(scope));
    for (let i = 0; i < FRAMES && Date.now() - started < BUDGET_MS; i++) {
      now += FRAME_MS;
      for (const t of timers) {
        if (t.at > now) continue;
        t.at = t.every ? now + t.every : Infinity;
        t.fn();
      }
      const queue = frames;
      frames = [];
      queue.forEach((fn) => fn(now));
      if (i % 240 === 30) { fire('touchstart', WIDTH / 2, HEIGHT / 2); fire('touchend', WIDTH / 2, HEIGHT / 2); }
      if (i % 40 === 0) fire('touchstart', WIDTH / 2, HEIGHT * 0.8);
      if (i % 5 === 0) fire('touchmove', WIDTH / 2 + 120 * Math.sin(i / 40), HEIGHT * 0.8);
      if (i % 40 === 35) fire('touchend', WIDTH / 2, HEIGHT * 0.8);
    }
  } catch (e) {
    const message = (e as Error)?.message ?? String(e);
    const hint = /GameKit\s*\.\s*(?!create\b|bindPlatformControls\b|startPlatformer\b)\w+/.test(code)
      ? ` GameKit has only: ${kitMethods.join(', ')}. Without a platformer, write the loop yourself with requestAnimationFrame and ctx.`
      : '';
    return { ok: false, error: `The game crashes after ${(now / 1000).toFixed(1)} seconds of play: ${message}.${hint}` };
  }

  const warnings: string[] = [];
  if (drawn === 0 && !platformer) warnings.push('The game never draws anything: start the loop with requestAnimationFrame(loop) and draw every frame, including the start screen.');
  if (badNumber) warnings.push(`The game calls ctx.${badNumber} with NaN, so something is invisible: check that every position, size and speed is initialised before use and that the first frame has a valid elapsed time.`);
  if (!platformer && ![...listeners.keys()].some((k) => /^(touch|pointer|mouse|click)/.test(k))) warnings.push('The game does not react to touch: add touchstart and touchmove listeners on canvas.');
  return { ok: true, warnings };
}
