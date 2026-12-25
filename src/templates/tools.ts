import type { GeneratedModulePayload } from '../types/generatedModule';
import type { UiNode } from '../types/uiNodes';
import type { Pick2 } from './index';

type Meta = { id: string; name: string; icon: string; color: string; permissions?: GeneratedModulePayload['manifest']['permissions'] };

function make(meta: Meta, ui: UiNode, code: string): GeneratedModulePayload {
  return {
    manifest: {
      id: meta.id, name: meta.name, icon: meta.icon, color: meta.color, version: '1.0.0',
      runtime: 'javascript', permissions: meta.permissions ?? ['storage'], entry: 'logic.js', ui: 'ui.json',
    },
    ui,
    code,
  };
}

export function habits(t: Pick2) {
  const module = make(
    { id: 'habits', name: t('Abitudini', 'Habits'), icon: 'flame', color: '#f2683c' },
    {
      type: 'screen', title: t('Abitudini', 'Habits'), onFocus: 'load', gap: 18,
      theme: { bg: '#17100d', surface: '#241a15', border: '#3f2e25', primary: '#ff7a45', text: '#fff3ec', muted: '#c0a394' },
      components: [
        { type: 'progress', id: 'today', variant: 'ring', bind: 'doneToday', maxBind: 'count', label: '{{doneToday}}/{{count}}', size: 168 },
        { type: 'text', id: 'msg', bind: 'message', variant: 'subtitle', layout: { textAlign: 'center' } },
        { type: 'list', id: 'habits', bind: 'items', titleKey: 'name', subtitleKey: 'detail', doneKey: 'done', toggleAction: 'toggle', deleteAction: 'remove', emptyText: t('Aggiungi la prima abitudine qui sotto', 'Add your first habit below') },
        { type: 'box', direction: 'row', gap: 10, components: [
          { type: 'input', id: 'name', bind: 'draft', placeholder: t('Nuova abitudine', 'New habit'), layout: { flex: 1 } },
          { type: 'button', id: 'add', text: t('Aggiungi', 'Add'), action: 'add' },
        ] },
        { type: 'card', visibleWhen: 'items', components: [
          { type: 'text', id: 'wk', text: t('Ultimi 7 giorni', 'Last 7 days'), variant: 'title' },
          { type: 'chart', id: 'week', bind: 'week', kind: 'bar', height: 130, emptyText: t('Completa un’abitudine per iniziare', 'Complete a habit to get started') },
        ] },
      ],
    },
    `var DAYS = ${JSON.stringify(t('Dom,Lun,Mar,Mer,Gio,Ven,Sab', 'Sun,Mon,Tue,Wed,Thu,Fri,Sat').split(','))};
function key(offset) { var d = new Date(); d.setDate(d.getDate() - offset); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function streak(h) { var n = 0, i = h.log[key(0)] ? 0 : 1; while (h.log[key(i)] && n < 3650) { n++; i++; } return n; }
function view(data) {
  var today = key(0);
  var items = data.map(function (h) { var s = streak(h); return { id: h.id, name: h.name, done: !!h.log[today], detail: s === 1 ? '${t('1 giorno di fila', '1 day in a row')}' : s + ' ${t('giorni di fila', 'days in a row')}' }; });
  var done = items.filter(function (x) { return x.done; }).length;
  var week = [6, 5, 4, 3, 2, 1, 0].map(function (o) { var d = new Date(); d.setDate(d.getDate() - o); return { label: DAYS[d.getDay()], value: data.filter(function (h) { return h.log[key(o)]; }).length }; });
  var message = !items.length ? '${t('Piccoli passi, ogni giorno.', 'Small steps, every day.')}' : done === items.length ? '${t('Tutto fatto per oggi. Ottimo!', 'All done for today. Great job!')}' : '${t('Ancora', 'Still')} ' + (items.length - done) + ' ${t('per oggi', 'to go today')}';
  return { data: data, items: items, doneToday: done, count: items.length, week: week, message: message };
}
module.exports = { actions: {
  async load(api) { return view((await api.storage.load('habits')) || []); },
  async add(api, input, state) {
    var name = String(state.draft || '').trim();
    if (!name) return { message: '${t('Scrivi il nome dell’abitudine.', 'Type a name for the habit.')}' };
    var data = (state.data || []).concat([{ id: String(Date.now()), name: name, log: {} }]);
    await api.storage.save('habits', data);
    return Object.assign(view(data), { draft: '' });
  },
  async toggle(api, input, state) {
    var today = key(0);
    var data = (state.data || []).map(function (h) { if (h.id !== input.id) return h; var log = Object.assign({}, h.log); if (log[today]) delete log[today]; else log[today] = 1; return { id: h.id, name: h.name, log: log }; });
    await api.storage.save('habits', data);
    var next = view(data);
    if (next.count > 0 && next.doneToday === next.count) await api.haptics.notification('success'); else await api.haptics.impact('light');
    return next;
  },
  async remove(api, input, state) { var data = (state.data || []).filter(function (h) { return h.id !== input.id; }); await api.storage.save('habits', data); return view(data); }
} };`
  );
  return { description: t('Serie, anello del giorno e settimana', 'Streaks, daily ring and weekly view'), module };
}

export function expenses(t: Pick2) {
  const cats = [
    { value: 'food', label: t('Cibo', 'Food'), color: '#ffb03a', icon: 'restaurant' },
    { value: 'home', label: t('Casa', 'Home'), color: '#38a7f0', icon: 'home' },
    { value: 'move', label: t('Trasporti', 'Transport'), color: '#a78bfa', icon: 'car' },
    { value: 'fun', label: t('Svago', 'Fun'), color: '#ef5f86', icon: 'musical-notes' },
    { value: 'other', label: t('Altro', 'Other'), color: '#8fa3a0', icon: 'ellipsis-horizontal' },
  ];
  const module = make(
    { id: 'expenses', name: t('Spese', 'Expenses'), icon: 'wallet', color: '#14a37f' },
    {
      type: 'navigator', initialScreen: 'home',
      theme: { bg: '#0a1512', surface: '#12231e', border: '#214036', primary: '#2fd6a4', text: '#ecfbf5', muted: '#8fb3a6' },
      screens: {
        home: { type: 'screen', title: t('Spese', 'Expenses'), onFocus: 'load', gap: 16, components: [
          { type: 'box', direction: 'row', gap: 12, components: [
            { type: 'stat', id: 'm', bind: 'month', label: t('Questo mese', 'This month'), unit: '€', icon: 'calendar', layout: { flex: 1 } },
            { type: 'stat', id: 'd', bind: 'today', label: t('Oggi', 'Today'), unit: '€', icon: 'today', layout: { flex: 1 } },
          ] },
          { type: 'card', components: [
            { type: 'text', id: 'by', text: t('Per categoria', 'By category'), variant: 'title' },
            { type: 'chart', id: 'cat', bind: 'byCat', kind: 'donut', height: 140, emptyText: t('Nessuna spesa questo mese', 'No expenses this month') },
          ] },
          { type: 'button', id: 'new', text: t('Aggiungi spesa', 'Add expense'), icon: 'add', navigate: 'add' },
          { type: 'list', id: 'rows', bind: 'rows', titleKey: 'title', subtitleKey: 'when', valueKey: 'price', iconKey: 'icon', deleteAction: 'remove', emptyText: t('Le spese compariranno qui', 'Your expenses will show up here') },
        ] },
        add: { type: 'screen', title: t('Nuova spesa', 'New expense'), gap: 16, components: [
          { type: 'input', id: 'amount', bind: 'amount', placeholder: t('Importo in €', 'Amount in €'), keyboardType: 'decimal-pad', style: { fontSize: 30, fontWeight: '800', padding: 18 } },
          { type: 'select', id: 'catSel', bind: 'category', label: t('Categoria', 'Category'), options: cats.map(({ value, label }) => ({ value, label })) },
          { type: 'input', id: 'note', bind: 'note', placeholder: t('Nota (facoltativa)', 'Note (optional)') },
          { type: 'text', id: 'err', bind: 'error', style: { color: '#ff9b9b' } },
          { type: 'button', id: 'save', text: t('Salva', 'Save'), icon: 'checkmark', action: 'save' },
        ] },
      },
    },
    `var CATS = ${JSON.stringify(cats)};
function round(n) { return Math.round(n * 100) / 100; }
function cat(id) { return CATS.filter(function (c) { return c.value === id; })[0] || CATS[CATS.length - 1]; }
function view(list) {
  var now = new Date();
  var month = list.filter(function (x) { var d = new Date(x.at); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); });
  var today = month.filter(function (x) { return new Date(x.at).getDate() === now.getDate(); });
  var sum = function (a) { return round(a.reduce(function (t, x) { return t + x.amount; }, 0)); };
  return {
    list: list, month: sum(month), today: sum(today),
    byCat: CATS.map(function (c) { return { label: c.label, color: c.color, value: sum(month.filter(function (x) { return x.category === c.value; })) }; }).filter(function (c) { return c.value > 0; }).sort(function (a, b) { return b.value - a.value; }),
    rows: list.slice(0, 50).map(function (x) { var c = cat(x.category), d = new Date(x.at); return { id: x.id, title: x.note || c.label, when: d.getDate() + '/' + (d.getMonth() + 1) + ' · ' + c.label, price: x.amount.toFixed(2) + ' €', icon: c.icon }; })
  };
}
module.exports = { actions: {
  async load(api) { return view((await api.storage.load('expenses')) || []); },
  async save(api, input, state) {
    var amount = parseFloat(String(state.amount || '').replace(',', '.'));
    if (!(amount > 0)) return { error: '${t('Inserisci un importo maggiore di zero.', 'Enter an amount greater than zero.')}' };
    var item = { id: String(Date.now()), amount: round(amount), category: state.category || 'food', note: String(state.note || '').trim(), at: Date.now() };
    var list = [item].concat(state.list || []);
    await api.storage.save('expenses', list);
    await api.haptics.notification('success');
    return Object.assign(view(list), { amount: '', note: '', error: '', __navigate: '__back' });
  },
  async remove(api, input, state) { var list = (state.list || []).filter(function (x) { return x.id !== input.id; }); await api.storage.save('expenses', list); return view(list); }
} };`
  );
  return { description: t('Totali e grafico per categoria', 'Totals and category chart'), module };
}

export function focus(t: Pick2) {
  const module = make(
    { id: 'focus', name: t('Concentrazione', 'Focus'), icon: 'timer', color: '#d63f5c' },
    {
      type: 'screen', title: t('Concentrazione', 'Focus'), onFocus: 'load', gap: 20,
      theme: { bg: '#170b10', surface: '#26131b', border: '#47222f', primary: '#ff5f7e', text: '#fff0f3', muted: '#c597a4' },
      components: [
        { type: 'text', id: 'mode', bind: 'mode', variant: 'title', layout: { textAlign: 'center' } },
        { type: 'progress', id: 'ring', variant: 'ring', bind: 'left', maxBind: 'total', label: '{{clock}}', size: 260 },
        { type: 'button', id: 'start', text: t('Inizia', 'Start'), icon: 'play', action: 'start', visibleWhen: '!running' },
        { type: 'button', id: 'pause', text: t('Pausa', 'Pause'), icon: 'pause', action: 'pause', variant: 'secondary', visibleWhen: 'running' },
        { type: 'button', id: 'reset', text: t('Ricomincia', 'Reset'), action: 'reset', variant: 'ghost' },
        { type: 'card', visibleWhen: '!running', components: [
          { type: 'slider', id: 'work', bind: 'work', label: t('Concentrazione', 'Focus'), min: 5, max: 60, step: 5, unit: 'min', action: 'settings' },
          { type: 'slider', id: 'rest', bind: 'rest', label: t('Pausa', 'Break'), min: 1, max: 20, step: 1, unit: 'min', action: 'settings' },
        ] },
        { type: 'stat', id: 'done', bind: 'sessions', label: t('Sessioni completate oggi', 'Sessions completed today'), icon: 'trophy' },
        { type: 'timer', id: 'tick', tickAction: 'tick', intervalMs: 500, activeBind: 'running' },
      ],
    },
    `function clock(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
function day() { return new Date().toDateString(); }
function phase(state, isBreak) { var total = (isBreak ? Number(state.rest) || 5 : Number(state.work) || 25) * 60; return { isBreak: isBreak, total: total, left: total, clock: clock(total), running: false, endAt: 0, mode: isBreak ? '${t('Fai una pausa', 'Take a break')}' : '${t('Tempo di concentrarsi', 'Time to focus')}' }; }
module.exports = { actions: {
  async load(api, input, state) {
    if (state.running) return {};
    var s = (await api.storage.load('focus')) || {};
    var base = { work: s.work || 25, rest: s.rest || 5, sessions: s.day === day() ? s.sessions || 0 : 0 };
    return Object.assign(base, phase(base, false));
  },
  async start(api, input, state) { var left = Number(state.left) || 1500; await api.haptics.impact('medium'); return { running: true, endAt: Date.now() + left * 1000 }; },
  async pause(api, input, state) { return { running: false, left: Math.max(1, (Number(state.endAt) - Date.now()) / 1000) }; },
  async reset(api, input, state) { return phase(state, false); },
  async settings(api, input, state) {
    await api.storage.save('focus', { work: Number(state.work) || 25, rest: Number(state.rest) || 5, day: day(), sessions: Number(state.sessions) || 0 });
    return phase(state, !!state.isBreak);
  },
  async tick(api, input, state) {
    if (!state.endAt) return { running: false };
    var left = (Number(state.endAt) - Date.now()) / 1000;
    if (left > 0) return { left: left, clock: clock(left) };
    await api.haptics.notification('success');
    var sessions = (Number(state.sessions) || 0) + (state.isBreak ? 0 : 1);
    await api.storage.save('focus', { work: Number(state.work) || 25, rest: Number(state.rest) || 5, day: day(), sessions: sessions });
    await api.tts.speak(state.isBreak ? '${t('Pausa finita', 'Break is over')}' : '${t('Ottimo lavoro, fai una pausa', 'Great work, take a break')}', { language: '${t('it-IT', 'en-US')}' });
    return Object.assign(phase(state, !state.isBreak), { sessions: sessions });
  }
} };`
  );
  return { description: t('Timer a sessioni con pause', 'Session timer with breaks'), module };
}

export function splitBill(t: Pick2) {
  const module = make(
    { id: 'split-bill', name: t('Dividi il conto', 'Split the bill'), icon: 'people', color: '#e0a100', permissions: [] },
    {
      type: 'screen', title: t('Dividi il conto', 'Split the bill'), onFocus: 'calc', gap: 18,
      theme: { bg: '#14120a', surface: '#221f12', border: '#3d3820', primary: '#ffc83d', text: '#fffbea', muted: '#bdb48c' },
      components: [
        { type: 'text', id: 'l', text: t('A testa', 'Each person pays'), variant: 'subtitle', layout: { textAlign: 'center' } },
        { type: 'text', id: 'each', bind: 'each', text: '0.00 €', variant: 'display', layout: { textAlign: 'center' }, style: { fontSize: 60, color: '#ffc83d' } },
        { type: 'text', id: 'sum', bind: 'summary', variant: 'caption', layout: { textAlign: 'center' } },
        { type: 'card', components: [
          { type: 'slider', id: 'bill', bind: 'bill', label: t('Conto', 'Bill'), min: 5, max: 300, step: 1, unit: '€', action: 'calc' },
          { type: 'slider', id: 'people', bind: 'people', label: t('Persone', 'People'), min: 1, max: 20, step: 1, action: 'calc' },
          { type: 'slider', id: 'tip', bind: 'tip', label: t('Mancia', 'Tip'), min: 0, max: 30, step: 1, unit: '%', action: 'calc' },
          { type: 'switch', id: 'round', bind: 'round', label: t('Arrotonda all’euro', 'Round up to whole euros'), action: 'calc' },
        ] },
        { type: 'button', id: 'share', text: t('Condividi', 'Share'), icon: 'share-social', action: 'share' },
      ],
    },
    `function compute(state) {
  var bill = Number(state.bill) || 60, people = Math.max(1, Number(state.people) || 4), tip = state.tip == null || state.tip === '' ? 0 : Number(state.tip);
  var total = bill * (1 + tip / 100), each = total / people;
  if (state.round) each = Math.ceil(each); 
  return { bill: bill, people: people, tip: tip, each: each.toFixed(2) + ' €', summary: '${t('Totale', 'Total')} ' + (state.round ? each * people : total).toFixed(2) + ' € · ' + people + ' ${t('persone', 'people')}' };
}
module.exports = { actions: {
  async calc(api, input, state) { if (!state.ready) return Object.assign(compute({ bill: 60, people: 4, tip: 0 }), { ready: true }); return compute(state); },
  async share(api, input, state) { var r = compute(state); await api.share.text('${t('A testa', 'Each')}: ' + r.each + ' (' + r.summary + ')'); return r; }
} };`
  );
  return { description: t('Quote, mancia e arrotondamento', 'Shares, tip and rounding'), module };
}

export function shopping(t: Pick2) {
  const module = make(
    { id: 'shopping', name: t('Lista spesa', 'Shopping list'), icon: 'cart', color: '#2f80ed' },
    {
      type: 'screen', title: t('Lista spesa', 'Shopping list'), onFocus: 'load', gap: 16,
      theme: { bg: '#0b111c', surface: '#141e2e', border: '#26364f', primary: '#5aa2ff', text: '#eef5ff', muted: '#93a7c4' },
      components: [
        { type: 'progress', id: 'p', bind: 'got', maxBind: 'count', label: '{{got}} ${of} {{count}}'.replace('${of}', t('di', 'of')), visibleWhen: 'items' },
        { type: 'box', direction: 'row', gap: 10, components: [
          { type: 'input', id: 'draft', bind: 'draft', placeholder: t('Latte, pane, uova', 'Milk, bread, eggs'), layout: { flex: 1 } },
          { type: 'button', id: 'add', text: t('Aggiungi', 'Add'), action: 'add' },
        ] },
        { type: 'text', id: 'tip', text: t('Separa più prodotti con una virgola.', 'Separate several items with commas.'), variant: 'caption' },
        { type: 'list', id: 'items', bind: 'items', titleKey: 'name', doneKey: 'done', toggleAction: 'toggle', deleteAction: 'remove', emptyText: t('La lista è vuota', 'Your list is empty') },
        { type: 'box', direction: 'row', gap: 10, visibleWhen: 'items', components: [
          { type: 'button', id: 'clear', text: t('Togli i presi', 'Remove checked'), variant: 'secondary', action: 'clear', layout: { flex: 1 } },
          { type: 'button', id: 'share', text: t('Condividi', 'Share'), icon: 'share-social', variant: 'secondary', action: 'share', layout: { flex: 1 } },
        ] },
      ],
    },
    `function view(items) { var sorted = items.filter(function (x) { return !x.done; }).concat(items.filter(function (x) { return x.done; })); return { items: sorted, count: items.length, got: items.filter(function (x) { return x.done; }).length }; }
async function store(api, items) { await api.storage.save('items', items); return view(items); }
module.exports = { actions: {
  async load(api) { return view((await api.storage.load('items')) || []); },
  async add(api, input, state) {
    var names = String(state.draft || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    if (!names.length) return {};
    var fresh = names.map(function (name, i) { return { id: Date.now() + '-' + i, name: name, done: false }; });
    return Object.assign(await store(api, fresh.concat(state.items || [])), { draft: '' });
  },
  async toggle(api, input, state) { await api.haptics.selection(); return store(api, (state.items || []).map(function (x) { return x.id === input.id ? { id: x.id, name: x.name, done: !x.done } : x; })); },
  async remove(api, input, state) { return store(api, (state.items || []).filter(function (x) { return x.id !== input.id; })); },
  async clear(api, input, state) { return store(api, (state.items || []).filter(function (x) { return !x.done; })); },
  async share(api, input, state) { var left = (state.items || []).filter(function (x) { return !x.done; }).map(function (x) { return '• ' + x.name; }); if (left.length) await api.share.text(left.join('\\n')); return {}; }
} };`
  );
  return { description: t('Spunta, ordina e condividi', 'Check off, sort and share'), module };
}
