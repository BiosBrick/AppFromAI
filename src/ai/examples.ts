import { gameModeOf, isGameRequest } from './appSchema';
import type { GeneratedModulePayload } from '../types/generatedModule';

/**
 * App di riferimento per i modelli locali: per i generi in cui sbagliano più spesso la logica,
 * vedere un'app simile che funziona conta più di altre istruzioni. I test le eseguono davvero.
 */
type Example = { id: string; match: RegExp; module: Pick<GeneratedModulePayload, 'manifest' | 'ui' | 'code'> };

const manifest = (id: string, name: string, icon: string, color: string, permissions: string[] = []) =>
  ({ id, name, version: '1.0.0', runtime: 'javascript', icon, color, permissions, entry: 'logic.js', ui: 'ui.json' }) as Example['module']['manifest'];

const flex = { flex: 1 };
const key = (k: string) => ({ type: 'button' as const, id: `k${k}`, text: k, variant: 'secondary' as const, action: 'digit', actionInput: { d: k }, layout: flex });
const op = (o: string) => ({ type: 'button' as const, id: `op${o}`, text: o, action: 'operator', actionInput: { op: o }, layout: flex });
const fn = (text: string, action: string) => ({ type: 'button' as const, id: action, text, variant: 'secondary' as const, action, layout: flex });
const row = (...components: Example['module']['ui'][]) => ({ type: 'box' as const, direction: 'row' as const, gap: 10, components });

const calculator: Example = {
  id: 'calculator',
  match: /calcolatr|calcolator|calculat|calculad|taschenrechner|rechner/i,
  module: {
    manifest: manifest('calculator', 'Calculator', 'calculator', '#f59e0b'),
    ui: {
      type: 'screen', title: 'Calculator', onFocus: 'clear', gap: 10,
      theme: { bg: '#0b0f17', surface: '#161d2b', border: '#2b354a', primary: '#f59e0b', text: '#f8fafc', muted: '#94a3b8' },
      components: [
        { type: 'card', components: [
          { type: 'text', bind: 'expr', variant: 'caption', layout: { textAlign: 'right' } },
          { type: 'text', bind: 'display', variant: 'display', layout: { textAlign: 'right' } },
        ] },
        row({ type: 'button', id: 'clear', text: 'C', variant: 'danger', action: 'clear', layout: flex }, fn('±', 'negate'), fn('%', 'percent'), op('÷')),
        row(key('7'), key('8'), key('9'), op('×')),
        row(key('4'), key('5'), key('6'), op('-')),
        row(key('1'), key('2'), key('3'), op('+')),
        row(fn('⌫', 'back'), key('0'), key('.'), { type: 'button', id: 'eq', text: '=', action: 'equals', layout: flex }),
      ],
    },
    code: `const START = { display: '0', expr: '', first: null, op: '', fresh: true };
function compute(a, b, op) {
  if (op === '+') return a + b;
  if (op === '-') return a - b;
  if (op === '×') return a * b;
  return a / b;
}
function show(n) { return String(Number(n.toPrecision(12))); }
module.exports = { actions: {
  async clear() { return START; },
  async digit(api, input, state) {
    if (state.fresh) return { display: input.d === '.' ? '0.' : input.d, fresh: false };
    if (input.d === '.' && state.display.includes('.')) return {};
    if (state.display.length >= 12) return {};
    return { display: state.display === '0' && input.d !== '.' ? input.d : state.display + input.d };
  },
  async operator(api, input, state) {
    const current = Number(state.display) || 0;
    const first = state.op && !state.fresh ? compute(state.first, current, state.op) : current;
    if (!Number.isFinite(first)) return { ...START, expr: 'Cannot divide by zero' };
    return { first: first, op: input.op, display: show(first), expr: show(first) + ' ' + input.op, fresh: true };
  },
  async equals(api, input, state) {
    if (!state.op) return {};
    const second = Number(state.display) || 0;
    const result = compute(state.first, second, state.op);
    if (!Number.isFinite(result)) return { ...START, expr: 'Cannot divide by zero' };
    return { display: show(result), expr: show(state.first) + ' ' + state.op + ' ' + show(second) + ' =', first: null, op: '', fresh: true };
  },
  async negate(api, input, state) { return { display: show(-(Number(state.display) || 0)), fresh: false }; },
  async percent(api, input, state) { return { display: show((Number(state.display) || 0) / 100), fresh: false }; },
  async back(api, input, state) { return { display: state.fresh || state.display.length < 2 ? '0' : state.display.slice(0, -1) }; }
} };`,
  },
};

const option = (i: number) => ({ type: 'button' as const, id: `o${i}`, text: `{{options[${i}]}}`, variant: 'secondary' as const, action: 'answer', actionInput: { index: i }, visibleWhen: 'phase==question' });

const quiz: Example = {
  id: 'quiz',
  match: /quiz|trivia|domand|question|pregunt|frage|flashcard|indovin|guess/i,
  module: {
    manifest: manifest('quiz', 'Quiz', 'school', '#6366f1', ['storage']),
    ui: {
      type: 'screen', title: 'Quiz', onFocus: 'load', gap: 14,
      theme: { bg: '#0f1024', surface: '#1b1d3a', border: '#343766', primary: '#6366f1', text: '#f5f5ff', muted: '#a3a6cc' },
      components: [
        row({ type: 'stat', bind: 'score', label: 'Score', icon: 'star' }, { type: 'stat', bind: 'best', label: 'Best', icon: 'trophy' }),
        { type: 'progress', bind: 'index', maxBind: 'total', label: '{{index}} / {{total}}' },
        { type: 'text', bind: 'prompt', variant: 'title' },
        option(0), option(1), option(2), option(3),
        { type: 'text', bind: 'feedback', variant: 'subtitle' },
        { type: 'button', id: 'next', text: 'Next', icon: 'arrow-forward', action: 'next', visibleWhen: 'phase==answered' },
        { type: 'button', id: 'start', text: 'New game', icon: 'play', action: 'start', visibleWhen: 'phase==over' },
        { type: 'list', bind: 'history', titleKey: 'result', subtitleKey: 'date', emptyText: 'No games yet' },
      ],
    },
    code: `const QUESTIONS = [
  { q: 'Which planet is the largest?', right: 'Jupiter', wrong: ['Mars', 'Venus', 'Saturn'] },
  { q: 'How many legs does a spider have?', right: '8', wrong: ['6', '10', '12'] },
  { q: 'What is H2O?', right: 'Water', wrong: ['Salt', 'Oxygen', 'Iron'] }
];
const ROUNDS = 10;
function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
function ask(deck, index) {
  const item = QUESTIONS[deck[index]];
  return { index: index, prompt: item.q, options: shuffle([item.right].concat(item.wrong)), right: item.right, feedback: '', phase: 'question' };
}
function newGame() {
  const deck = shuffle(QUESTIONS.map(function (x, i) { return i; })).slice(0, ROUNDS);
  return { deck: deck, total: deck.length, score: 0, ...ask(deck, 0) };
}
module.exports = { actions: {
  async load(api, input, state) {
    const history = (await api.storage.load('history')) || [];
    return { history: history, best: history.reduce(function (m, h) { return Math.max(m, h.score); }, 0), ...(state.deck ? {} : newGame()) };
  },
  async start() { return newGame(); },
  async answer(api, input, state) {
    if (state.phase !== 'question') return {};
    const ok = state.options[input.index] === state.right;
    await api.haptics.notification(ok ? 'success' : 'error');
    return { phase: 'answered', score: state.score + (ok ? 1 : 0), feedback: ok ? 'Correct!' : 'It was ' + state.right };
  },
  async next(api, input, state) {
    if (state.phase !== 'answered') return {};
    if (state.index + 1 < state.total) return ask(state.deck, state.index + 1);
    const game = { id: String(Date.now()), score: state.score, result: state.score + ' / ' + state.total, date: new Date().toLocaleDateString() };
    const history = [game].concat(state.history || []).slice(0, 50);
    await api.storage.save('history', history);
    return { phase: 'over', index: state.total, prompt: 'Game over: ' + game.result, feedback: '', history: history, best: Math.max(state.best || 0, state.score) };
  }
} };`,
  },
};

const tracker: Example = {
  id: 'tracker',
  match: /diari|registr|tracc|tracker|log\b|journal|grafic|chart|progress|andament|statistic|seguimiento|suivi|tagebuch|spes[ae]|expense|budget|peso\b|weight|umore|mood|allenament|palestra|workout|sonno|sleep/i,
  module: {
    manifest: manifest('weight-log', 'Weight', 'trending-up', '#10b981', ['storage']),
    ui: {
      type: 'screen', title: 'Weight', onFocus: 'load', gap: 14,
      theme: { bg: '#06130f', surface: '#0f231c', border: '#1f4236', primary: '#10b981', text: '#ecfdf5', muted: '#86b3a3' },
      components: [
        row({ type: 'stat', bind: 'last', label: 'Last', unit: 'kg' }, { type: 'stat', bind: 'change', label: 'Change', unit: 'kg' }),
        { type: 'card', components: [
          { type: 'select', id: 'who', bind: 'who', label: 'Person', options: [{ label: 'Me', value: 'me' }, { label: 'Partner', value: 'partner' }], action: 'choose' },
          { type: 'input', id: 'kg', bind: 'kg', placeholder: 'Weight in kg', keyboardType: 'decimal-pad' },
          { type: 'text', bind: 'message', variant: 'caption' },
          { type: 'button', id: 'add', text: 'Save', icon: 'add', action: 'add' },
        ] },
        { type: 'chart', bind: 'points', kind: 'line', height: 180, emptyText: 'Add a value to see the chart' },
        { type: 'list', bind: 'rows', titleKey: 'title', subtitleKey: 'date', deleteAction: 'remove', emptyText: 'Nothing saved yet' },
      ],
    },
    code: `function view(entries, who) {
  const mine = entries.filter(function (e) { return e.who === who; });
  const last = mine.length ? mine[mine.length - 1].kg : 0;
  return {
    entries: entries, who: who, last: last,
    change: mine.length ? Math.round((last - mine[0].kg) * 10) / 10 : 0,
    points: mine.slice(-12).map(function (e) { return { label: e.date.slice(0, 5), value: e.kg }; }),
    rows: mine.slice().reverse().map(function (e) { return { id: e.id, title: e.kg + ' kg', date: e.date }; })
  };
}
module.exports = { actions: {
  async load(api, input, state) { return view((await api.storage.load('entries')) || [], state.who || 'me'); },
  async choose(api, input, state) { return view(state.entries || [], state.who); },
  async add(api, input, state) {
    const kg = Number(String(state.kg || '').replace(',', '.'));
    if (!(kg > 0)) return { message: 'Enter a valid weight' };
    const now = new Date();
    const date = String(now.getDate()).padStart(2, '0') + '/' + String(now.getMonth() + 1).padStart(2, '0') + '/' + now.getFullYear();
    const entries = (state.entries || []).concat([{ id: String(Date.now()), who: state.who, kg: kg, date: date }]);
    await api.storage.save('entries', entries);
    await api.haptics.notification('success');
    return { ...view(entries, state.who), kg: '', message: 'Saved' };
  },
  async remove(api, input, state) {
    const entries = (state.entries || []).filter(function (e) { return e.id !== input.id; });
    await api.storage.save('entries', entries);
    return view(entries, state.who);
  }
} };`,
  },
};

const timer: Example = {
  id: 'timer',
  match: /timer|cronometr|stopwatch|countdown|conto alla rovescia|pomodoro|temporizz|minuter|chrono/i,
  module: {
    manifest: manifest('tea-timer', 'Tea timer', 'timer', '#fb923c', ['notifications']),
    ui: {
      type: 'screen', title: 'Tea timer', onFocus: 'load', gap: 16,
      theme: { bg: '#170f08', surface: '#271a0f', border: '#48301b', primary: '#fb923c', text: '#fff7ed', muted: '#c9a68a' },
      components: [
        { type: 'progress', id: 'ring', variant: 'ring', bind: 'left', maxBind: 'total', label: '{{clock}}', size: 240 },
        { type: 'text', bind: 'message', variant: 'subtitle', layout: { textAlign: 'center' } },
        { type: 'select', id: 'tea', bind: 'tea', label: 'Tea', options: [{ label: 'Green 2 min', value: 'green' }, { label: 'Black 4 min', value: 'black' }], action: 'choose', visibleWhen: '!running' },
        { type: 'button', id: 'start', text: 'Start', icon: 'play', action: 'start', visibleWhen: '!running' },
        { type: 'button', id: 'pause', text: 'Pause', icon: 'pause', variant: 'secondary', action: 'pause', visibleWhen: 'running' },
        { type: 'button', id: 'reset', text: 'Reset', variant: 'ghost', action: 'choose' },
        { type: 'timer', id: 'tick', tickAction: 'tick', intervalMs: 500, activeBind: 'running' },
      ],
    },
    code: `const SECONDS = { green: 120, black: 240 };
function clock(s) { const n = Math.max(0, Math.ceil(s)); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); }
function ready(tea) { return { tea: tea, total: SECONDS[tea], left: SECONDS[tea], clock: clock(SECONDS[tea]), running: false, endAt: 0, message: 'Ready to start' }; }
module.exports = { actions: {
  async load(api, input, state) { return state.running ? {} : ready(state.tea || 'green'); },
  async choose(api, input, state) { return ready(state.tea || 'green'); },
  async start(api, input, state) { return { running: true, endAt: Date.now() + state.left * 1000, message: 'Brewing' }; },
  async pause(api, input, state) { return { running: false, left: Math.max(1, (state.endAt - Date.now()) / 1000), message: 'Paused' }; },
  async tick(api, input, state) {
    if (!state.running) return {};
    const left = (state.endAt - Date.now()) / 1000;
    if (left > 0) return { left: left, clock: clock(left) };
    await api.haptics.notification('success');
    await api.notifications.schedule('Tea timer', 'Your tea is ready', 1);
    return { ...ready(state.tea), message: 'Your tea is ready' };
  }
} };`,
  },
};

/** Va bene per qualsiasi elenco: è il riferimento quando nessun altro esempio somiglia alla richiesta. */
const collection: Example = {
  id: 'collection',
  match: /./,
  module: {
    manifest: manifest('plants', 'Plants', 'leaf', '#22c55e', ['storage']),
    ui: {
      type: 'screen', title: 'Plants', onFocus: 'load', gap: 14,
      theme: { bg: '#08140b', surface: '#102316', border: '#1f4229', primary: '#22c55e', text: '#f0fdf4', muted: '#8fb39b' },
      components: [
        row({ type: 'stat', bind: 'count', label: 'Plants' }, { type: 'stat', bind: 'spent', label: 'Spent', unit: '€' }),
        { type: 'card', components: [
          { type: 'input', id: 'name', bind: 'name', placeholder: 'Plant name' },
          { type: 'input', id: 'price', bind: 'price', placeholder: 'Price', keyboardType: 'decimal-pad' },
          { type: 'select', id: 'room', bind: 'room', label: 'Room', options: [{ label: 'Kitchen', value: 'Kitchen' }, { label: 'Balcony', value: 'Balcony' }] },
          { type: 'switch', id: 'sunny', bind: 'sunny', label: 'Needs sun' },
          { type: 'text', bind: 'message', variant: 'caption' },
          { type: 'button', id: 'add', text: 'Add', icon: 'add', action: 'add' },
        ] },
        { type: 'list', bind: 'rows', titleKey: 'title', subtitleKey: 'detail', valueKey: 'price', doneKey: 'done', toggleAction: 'toggle', deleteAction: 'remove', emptyText: 'Add your first plant' },
      ],
    },
    code: `function view(items) {
  return {
    items: items, count: items.length,
    spent: Math.round(items.reduce(function (t, x) { return t + x.cost; }, 0) * 100) / 100,
    rows: items.map(function (x) { return { id: x.id, title: x.name, detail: x.room + (x.sunny ? ', sun' : ', shade'), price: x.cost + ' €', done: x.done }; })
  };
}
module.exports = { actions: {
  async load(api, input, state) { return { room: state.room || 'Kitchen', ...view((await api.storage.load('items')) || []) }; },
  async add(api, input, state) {
    const name = String(state.name || '').trim();
    const cost = Number(String(state.price || '0').replace(',', '.'));
    if (!name || !(cost >= 0)) return { message: 'Enter a name and a valid price' };
    const items = (state.items || []).concat([{ id: String(Date.now()), name: name, cost: cost, room: state.room, sunny: !!state.sunny, done: false }]);
    await api.storage.save('items', items);
    return { ...view(items), name: '', price: '', message: 'Added' };
  },
  async toggle(api, input, state) {
    const items = state.items.map(function (x) { return x.id === input.id ? { ...x, done: !x.done } : x; });
    await api.storage.save('items', items);
    return view(items);
  },
  async remove(api, input, state) {
    const items = state.items.filter(function (x) { return x.id !== input.id; });
    await api.storage.save('items', items);
    return view(items);
  }
} };`,
  },
};

/** Gioco d'azione: mostra ciclo, tocco, punteggio, fine partita e ripartenza. */
const game: Example = {
  id: 'game',
  match: /(?!)/,
  module: {
    manifest: manifest('bounce', 'Bounce', 'game-controller', '#6366f1'),
    ui: {
      type: 'screen', title: 'Bounce', gap: 0,
      theme: { bg: '#05070f', surface: '#10131f', border: '#23283a', primary: '#6366f1', text: '#f5f7ff', muted: '#8b93ad' },
      components: [{ type: 'webGame', id: 'game', width: 360, height: 600 }],
    },
    code: `let mode = 'start', score = 0, best = 0, last = 0, sparks = [];
const paddle = { x: WIDTH / 2, y: HEIGHT - 60, w: 90, h: 14 };
const ball = { x: 0, y: 0, vx: 0, vy: 0, r: 10 };
function reset() { score = 0; sparks = []; ball.x = WIDTH / 2; ball.y = 120; ball.vx = 140; ball.vy = 220; mode = 'play'; }
function burst(x, y) { for (let i = 0; i < 12; i++) sparks.push({ x: x, y: y, vx: (Math.random() - 0.5) * 240, vy: -Math.random() * 200, life: 0.5 }); }
function move(e) { e.preventDefault(); paddle.x = Math.max(paddle.w / 2, Math.min(WIDTH - paddle.w / 2, e.touches[0].clientX)); }
canvas.addEventListener('touchstart', function (e) { move(e); if (mode !== 'play') reset(); }, { passive: false });
canvas.addEventListener('touchmove', move, { passive: false });
function update(dt) {
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); }
  if (ball.x > WIDTH - ball.r) { ball.x = WIDTH - ball.r; ball.vx = -Math.abs(ball.vx); }
  if (ball.y < ball.r) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); }
  if (ball.vy > 0 && Math.abs(ball.y - paddle.y) < ball.r + paddle.h / 2 && Math.abs(ball.x - paddle.x) < paddle.w / 2 + ball.r) {
    score++; ball.vy = -Math.abs(ball.vy) * 1.05; ball.vx = (ball.x - paddle.x) * 6; burst(ball.x, ball.y);
  }
  if (ball.y > HEIGHT + 30) { best = Math.max(best, score); mode = 'over'; }
}
function label(text, y, size) { ctx.fillStyle = '#f5f7ff'; ctx.font = 'bold ' + size + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(text, WIDTH / 2, y); }
function draw(dt) {
  ctx.fillStyle = '#05070f'; ctx.fillRect(0, 0, WIDTH, HEIGHT);
  sparks.forEach(function (s) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; ctx.fillStyle = '#facc15'; ctx.fillRect(s.x, s.y, 4, 4); });
  sparks = sparks.filter(function (s) { return s.life > 0; });
  ctx.fillStyle = '#6366f1'; ctx.fillRect(paddle.x - paddle.w / 2, paddle.y - paddle.h / 2, paddle.w, paddle.h);
  if (mode === 'play') { ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill(); label(String(score), 50, 32); }
  if (mode === 'start') { label('Bounce', 240, 40); label('Tap to start, drag to move', 290, 18); }
  if (mode === 'over') { label('Game over: ' + score, 240, 32); label('Best ' + best + ' - tap to retry', 290, 18); }
}
function loop(t) {
  const dt = Math.min(0.033, (t - (last || t)) / 1000); last = t;
  if (mode === 'play') update(dt);
  draw(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);`,
  },
};

export const EXAMPLES: readonly Example[] = [game, calculator, quiz, timer, tracker, collection];

export function findExample(request: string): Example | undefined {
  if (gameModeOf(request) === 'canvas') return game;
  const found = EXAMPLES.find((e) => e.match.test(request));
  // Un gioco non somiglia a un elenco: meglio nessun esempio che uno fuorviante.
  return found === collection && isGameRequest(request) ? undefined : found;
}
