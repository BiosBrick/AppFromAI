import { EXPRESSION_SOURCE } from './expression';

/**
 * Motore delle app a blocchi: legge la costante APP (scritta dal compositore) e crea le action.
 * È una stringa perché viaggia dentro ogni app salvata, che resta così autosufficiente.
 *
 * Chiavi di stato: i nomi scelti dal modello per campi, dati e raccolte; quelle con "_" sono interne.
 */
export const RUNTIME_SOURCE = `${EXPRESSION_SOURCE}
${String.raw`
const T = APP.t;
const WORDS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
function isDate(kind) { return kind === 'date'; }
function clockNow() { const d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function parseDate(v) {
  const s = String(v === undefined || v === null ? '' : v).trim();
  if (isIso(s)) return s;
  const m = s.match(/^(\d{1,2})[\/. -](\d{1,2})(?:[\/. -](\d{2,4}))?$/);
  if (!m) return '';
  const y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : new Date().getFullYear();
  const d = new Date(y, Number(m[2]) - 1, Number(m[1]));
  return d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[1]) ? isoOf(d) : '';
}
function showDate(v) { return isIso(v) ? v.slice(8) + '/' + v.slice(5, 7) + '/' + v.slice(0, 4) : String(v || ''); }
function show(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'boolean') return v ? T.yes : T.no;
  if (typeof v === 'number') {
    if (!isFinite(v)) return '–';
    return String(Math.round(v * 100) / 100).replace('.', T.comma);
  }
  if (Array.isArray(v)) return String(v.length);
  return isIso(v) ? showDate(v) : String(v);
}
function fill(parts, env) { return parts.map(function (p) { return typeof p === 'string' ? p : show(calc(p.e, env)); }).join(''); }
function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; }
  return a;
}
function newId() { return Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }

function fullRow(c, row, env) {
  const out = Object.assign({ checked: !!row.done }, row);
  c.fields.forEach(function (f) { if (f.kind === 'formula') out[f.key] = calc(f.formula, Object.assign({}, env, out)); });
  return out;
}
function environment(state) {
  const env = Object.assign({}, state);
  APP.engines.forEach(function (g) { if (g.type === 'timer') {
    const step = state[g.p + 'step'];
    const count = (g.phases || []).length || 1;
    const values = { phase: step < 0 ? '' : state[g.p + 'name'] || '', round: Math.floor(Math.max(0, step || 0) / count) + 1, seconds: Math.ceil((state[g.p + 'left'] || 0) / 1000), running: !!state[g.p + 'on'] };
    values.current_phase = values.currentPhase = values.phase; values.remaining = values.seconds;
    Object.keys(values).forEach(function (k) { if (!(k in state)) env[k] = values[k]; });
  } });
  APP.inputs.forEach(function (i) { if (isDate(i.kind)) env[i.key] = parseDate(state[i.key]); });
  APP.lists.forEach(function (c) { env[c.key] = state[c.key] || []; });
  APP.lists.forEach(function (c) { if (!c.twin) env[c.key] = env[c.key].map(function (r) { return fullRow(c, r, env); }); });
  APP.lists.forEach(function (c) { if (c.twin) env[c.twin] = env[c.key]; });
  APP.derived.forEach(function (d) { env[d.key] = calc(d.value, env); });
  return env;
}
function defaults() {
  const out = {};
  APP.data.forEach(function (d) { out[d.key] = d.value; });
  APP.inputs.forEach(function (i) { out[i.key] = isDate(i.kind) ? showDate(i.value === 'today' ? todayIso() : parseDate(i.value)) : i.value; });
  APP.lists.forEach(function (c) { if (!c.twin) out[c.key] = c.start.map(function (r, n) { const row = Object.assign({ id: 's' + n }, r); c.fields.forEach(function (f) { if (isDate(f.kind)) row[f.key] = r[f.key] === 'today' ? todayIso() : parseDate(r[f.key]); }); return row; }); });
  return out;
}
function saved(state) {
  const out = {};
  APP.data.concat(APP.inputs, APP.lists).forEach(function (d) { if (state[d.key] !== undefined) out[d.key] = state[d.key]; });
  APP.best.forEach(function (k) { if (state[k] !== undefined) out[k] = state[k]; });
  return out;
}

function fieldText(f, v) {
  if (v === undefined || v === null || v === '') return '';
  if (f.kind === 'rating') return '★★★★★'.slice(0, Math.round(num(v))) + '☆☆☆☆☆'.slice(0, 5 - Math.round(num(v)));
  if (f.kind === 'photo' || f.kind === 'audio') return '';
  const text = show(f.kind === 'number' ? num(v) : v);
  return f.unit ? text + ' ' + f.unit : text;
}
function listRows(c, env) {
  let rows = env[c.key].slice();
  const only = env[c.filterKey];
  if (c.filter && only) rows = rows.filter(function (r) { return same(String(r[c.filter]), only); });
  const search = String(env[c.searchKey] || '').trim().toLowerCase();
  if (search) rows = rows.filter(function (r) { return c.fields.some(function (f) { return String(r[f.key] === undefined ? '' : r[f.key]).toLowerCase().indexOf(search) >= 0; }); });
  if (c.where) rows = rows.filter(function (r) { return truthy(calc(c.where, Object.assign({}, env, r))); });
  if (c.sort) {
    const value = function (r) { const v = calc(c.sort, Object.assign({}, env, r)); return typeof v === 'string' && v !== '' && Number(v) === Number(v) ? Number(v) : v === undefined ? '' : v; };
    rows.sort(function (a, b) { const x = value(a); const y = value(b); const n = typeof x === 'string' || typeof y === 'string' ? String(x).localeCompare(String(y)) : num(x) - num(y); return c.desc ? -n : n; });
  } else rows.reverse();
  if (c.checkable) rows.sort(function (a, b) { return Number(!!a.done) - Number(!!b.done); });
  return rows.map(function (r) {
    const shown = function (f) { const t = fieldText(f, r[f.key]); return !t || f.kind === 'text' || f.kind === 'choice' || f.kind === 'date' || f.kind === 'time' || f.kind === 'rating' ? t : f.label + ': ' + t; };
    const rest = c.fields.filter(function (f) { return f.key !== c.title && f.key !== c.value && f.kind !== 'photo' && f.kind !== 'audio' && f.kind !== 'location'; }).map(shown).filter(Boolean).map(function (t) { return t.length > 60 ? t.slice(0, 57) + '…' : t; });
    const title = c.fields.filter(function (f) { return f.key === c.title; })[0];
    const side = c.fields.filter(function (f) { return f.key === c.value; })[0];
    return { id: r.id, title: fieldText(title, r[c.title]) || '—', sub: rest.join(' · '), value: side ? fieldText(side, r[side.key]) : null, done: !!r.done };
  });
}
function chartPoints(ch, env) {
  const c = APP.lists.filter(function (l) { return l.key === ch.of; })[0];
  const rows = env[ch.of] || [];
  const groups = [];
  rows.forEach(function (r, n) {
    const local = Object.assign({}, env, r);
    const by = ch.by ? calc(ch.by, local) : n + 1;
    const v = ch.how === 'count' ? 1 : num(calc(ch.value, local));
    const old = groups.filter(function (g) { return same(String(g.by), String(by)); })[0];
    if (old) { old.sum += v; old.n++; old.last = v; } else groups.push({ by: by, sum: v, n: 1, last: v });
  });
  if (groups.length && isIso(groups[0].by)) groups.sort(function (a, b) { return a.by < b.by ? -1 : 1; });
  return groups.slice(-14).map(function (g) {
    const v = ch.how === 'avg' ? g.sum / g.n : ch.how === 'last' ? g.last : g.sum;
    return { label: isIso(g.by) ? showDate(g.by).slice(0, 5) : show(g.by), value: Math.round(v * 100) / 100 };
  });
}

/* Tutto ciò che si vede viene ricalcolato dallo stato dopo ogni azione. */
function view(state) {
  const env = environment(state);
  const out = {};
  APP.show.forEach(function (s) {
    let v;
    try {
      v = s.parts ? fill(s.parts, env) : s.when ? truthy(calc(s.when, env)) : s.number ? num(calc(s.number, env)) : show(calc(s.value, env));
      if (typeof v === 'number' && !isFinite(v)) v = 0;
    } catch (e) { v = s.when ? false : '–'; }
    out[s.key] = v;
  });
  APP.lists.forEach(function (c) {
    const p = c.p;
    out[p + 'rows'] = listRows(c, env);
    const mode = state[p + 'mode'] || '';
    out[p + 'isList'] = mode === ''; out[p + 'isForm'] = mode === 'form' || mode === 'edit' || (c.inline && mode === ''); out[p + 'isView'] = mode === 'view'; out[p + 'canClose'] = mode === 'form' || mode === 'edit';
    if (mode === 'view') {
      const row = env[c.key].filter(function (r) { return r.id === state[p + 'id']; })[0] || {};
      c.fields.forEach(function (f) { out[p + 'd_' + f.key] = f.kind === 'photo' || f.kind === 'audio' ? row[f.key] || '' : fieldText(f, row[f.key]); });
    }
  });
  APP.charts.forEach(function (ch) { out[ch.key] = chartPoints(ch, env); });
  return out;
}

async function run(api, effects, state, row) {
  for (let n = 0; n < effects.length; n++) {
    const e = effects[n];
    /* Un sensore mancante o un permesso negato non deve fermare gli altri effetti. */
    try { await effect(api, e, state, row); } catch (err) { state._note = String((err && err.message) || err); }
  }
}
async function effect(api, e, state, row) {
    const env = Object.assign(environment(state), row ? row.values : {});
    if (e.when && !truthy(calc(e.when, env))) return;
    const text = function (k) { return fill(e[k] || [], env); };
    if (e.act === 'set') {
      let v = calc(e.to, env);
      if (typeof v === 'number' && !isFinite(v)) v = 0;
      if (row && row.list.fields.some(function (f) { return f.key === e.key; })) {
        state[row.list.key] = state[row.list.key].map(function (r) { if (r.id !== row.values.id) return r; const c = Object.assign({}, r); c[e.key] = v; return c; });
        row.values = Object.assign({}, row.values); row.values[e.key] = v;
      } else {
        const input = APP.inputs.filter(function (i) { return i.key === e.key; })[0];
        state[e.key] = input && isDate(input.kind) ? showDate(v) : input && input.kind !== 'yesno' && input.kind !== 'slider' ? show(v) : v;
      }
    } else if (e.act === 'add') {
      const item = { id: newId() };
      Object.keys(e.values).forEach(function (k) { item[k] = calc(e.values[k], env); });
      const list = APP.lists.filter(function (c) { return c.key === e.list; })[0];
      list.fields.forEach(function (f) { if (f.kind === 'yesno') item[f.key] = typeof item[f.key] === 'string' ? yesNo(item[f.key]) : !!item[f.key]; if (isDate(f.kind)) item[f.key] = parseDate(item[f.key]); });
      state[e.list] = (state[e.list] || []).concat([item]);
    } else if (e.act === 'clear') state[e.list] = [];
    else if (e.act === 'sound') await api.sound.play(text('sound'), { loop: !!e.loop });
    else if (e.act === 'stop_sound') { await api.sound.stop(); await api.tts.stop(); }
    else if (e.act === 'say') await api.tts.speak(text('text'), { language: T.voice });
    else if (e.act === 'vibrate') await api.haptics.notification('success');
    else if (e.act === 'notify') {
      const after = Math.max(1, Math.round(num(calc(e.after || '1', env))));
      const times = e.times ? Math.min(30, Math.max(1, Math.round(num(calc(e.times, env))))) : 1;
      for (let i = 1; i <= times; i++) await api.notifications.schedule(text('title') || APP.name, text('text'), after * i);
    }
    else if (e.act === 'share') await api.share.text(text('text'));
    else if (e.act === 'copy') { await api.clipboard.set(text('text')); state._note = T.copied; }
    else if (e.act === 'open') await api.linking.openUrl(encodeURI(text('url')));
    else if (e.act === 'map') { const place = calc(e.place, env); if (place) await api.linking.openUrl('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(String(place))); }
    else if (e.act === 'call') await api.linking.dialPhone(text('number'));
    else if (e.act === 'sms') await api.linking.sendSms(text('number'), text('text'));
    else if (e.act === 'email') await api.linking.composeEmail({ to: text('to'), subject: text('subject'), body: text('text') });
    else if (e.act === 'torch') await api.torch.setEnabled(truthy(calc(e.on, env)));
    else if (e.act === 'photo') { const p = await api.camera.takePhoto(); if (p) state[e.key] = (await api.files.save(e.key + newId(), p.fileUri || p.uri)).uri; }
    else if (e.act === 'scan') { const c = await api.qrScanner.scan(); if (c) state[e.key] = c; }
    else if (e.act === 'locate') { const p = await api.location.getCurrentPosition(); state[e.key] = p.latitude.toFixed(5) + ', ' + p.longitude.toFixed(5); }
    else if (e.act === 'sensor' && e.sensor === 'noise') state[e.key] = await api.audioRecorder.getLevel();
    else if (e.act === 'sensor' && e.sensor === 'steps') state[e.key] = num(env[e.key]) + (await api.sensors.getSteps()).steps;
    else if (e.act === 'sensor' && (e.sensor === 'tilt' || e.sensor === 'shake')) {
      const s = await api.sensors.getAccelerometer();
      const force = Math.sqrt(s.x * s.x + s.y * s.y + s.z * s.z) || 1;
      if (e.sensor === 'shake') state[e.key] = Math.round(Math.abs(force - 1) * 100) / 10;
      else {
        /* In piedi conta la rotazione del bordo rispetto all'angolo retto più vicino; steso, l'inclinazione del piano. */
        const flat = Math.abs(s.z) / force > 0.85;
        const turn = Math.atan2(s.x, s.y) * 180 / Math.PI;
        state[e.key] = Math.round((flat ? Math.asin(Math.min(1, Math.sqrt(s.x * s.x + s.y * s.y) / force)) * 180 / Math.PI * (s.x * s.z < 0 ? -1 : 1) : turn - 90 * Math.round(turn / 90)) * 10) / 10;
      }
    }
    else if (e.act === 'sensor') {
      const read = { motion: 'getAccelerometer', rotation: 'getGyroscope', compass: 'getMagnetometer', pressure: 'getBarometer', light: 'getLight' }[e.sensor];
      const s = await api.sensors[read]();
      if (e.sensor === 'compass') state[e.key] = Math.round((Math.atan2(s.y, s.x) * 180 / Math.PI + 270) % 360);
      else if (e.sensor === 'motion' || e.sensor === 'rotation') state[e.key] = Math.round(Math.sqrt(s.x * s.x + s.y * s.y + s.z * s.z) * 100) / 100;
      else state[e.key] = Math.round(num(s.pressure !== undefined ? s.pressure : s.illuminance) * 10) / 10;
    } else if (e.act === 'record') { if (truthy(calc(e.on, env))) { await api.audioRecorder.start(); } else { const r = await api.audioRecorder.stop(); if (r) state[e.key] = (await api.files.save(e.key + newId(), r.uri)).uri; } }
    else if (e.act === 'play') { if (env[e.key]) await api.audioPlayer.play(env[e.key]); }
    else if (e.act === 'goto') state._tab = String(e.tab);
}

let lastSaved = '';
/* Lettura dei dati salvati in corso, e ultimo stato completo: chi agisce prima che l'apertura finisca parte da qui, mai da uno stato vuoto. */
let reading = null, live = null;
/* Ogni action lavora su una copia dello stato; qui si salva e si ricalcola la vista. */
function action(body, quiet) {
  return async function (api, input, given) {
    if (reading) await reading;
    const state = Object.assign({}, given, given._open ? null : live);
    if (!quiet) state._note = '';
    try { await body(api, input, state); }
    catch (e) { if (!/permess|permission|denied|disponibile/i.test(String(e && e.message))) throw e; state._note = String(e.message); }
    const patch = {};
    Object.keys(state).forEach(function (k) { if (state[k] !== given[k]) patch[k] = state[k]; });
    if (live) live = state;
    const now = JSON.stringify(saved(state));
    if (now !== lastSaved) { lastSaved = now; await api.storage.save('app', saved(state)); }
    return Object.assign(patch, view(state));
  };
}
const A = {};
A.load = async function (api, input, given) {
  reading = api.storage.load('app').then(function (stored) {
    const state = Object.assign({}, given, defaults(), stored || {}, { _open: true });
    lastSaved = JSON.stringify(saved(state));
    if (!state._tab) state._tab = '0';
    APP.lists.forEach(function (c) { emptyForm(c, state); });
    APP.engines.forEach(function (g) { ENGINES[g.type].start(g, state); });
    live = state;
  });
  await reading;
  /* Posizione, voce e sensori possono metterci molto: intanto l'app si può già usare, e quei tocchi contano. */
  const before = live, state = Object.assign({}, live), found = {};
  await run(api, APP.onOpen, state);
  Object.keys(state).forEach(function (k) { if (state[k] !== before[k]) found[k] = state[k]; });
  live = Object.assign({}, live, found);
  return Object.assign({}, live, view(live));
};
A.change = action(async function () {}, true);
A.tap = action(async function (api, input, state) {
  const b = APP.buttons[input.n];
  await run(api, b, state);
});
APP.every.forEach(function (t, n) { A['every' + n] = action(async function (api, input, state) { await run(api, t.do, state); }, true); });

function emptyForm(c, state, keep) {
  c.fields.forEach(function (f) {
    if (f.kind === 'formula') return;
    const k = c.p + 'f_' + f.key;
    if (keep && (f.kind === 'choice' || f.kind === 'date')) return;
    if (f.kind === 'time') { state[k] = clockNow(); return; }
    state[k] = f.value !== undefined && !isDate(f.kind) ? f.value : isDate(f.kind) ? (f.value === '' ? '' : showDate(todayIso())) : f.kind === 'yesno' ? false : f.kind === 'rating' ? 3 : f.kind === 'choice' ? (f.options[0] || '') : '';
  });
}
APP.lists.forEach(function (c, n) {
  const p = c.p;
  const find = function (state) { return (state[c.key] || []).filter(function (r) { return r.id === state[p + 'id']; })[0]; };
  A['new' + n] = action(async function (api, input, state) { emptyForm(c, state); state[p + 'mode'] = 'form'; state[p + 'msg'] = ''; });
  A['close' + n] = action(async function (api, input, state) { state[p + 'mode'] = state[p + 'mode'] === 'edit' ? 'view' : ''; state[p + 'msg'] = ''; state[p + 'sure'] = false; if (c.inline) emptyForm(c, state); });
  A['open' + n] = action(async function (api, input, state) { state[p + 'id'] = input.id; state[p + 'mode'] = 'view'; state[p + 'msg'] = ''; state[p + 'sure'] = false; });
  A['edit' + n] = action(async function (api, input, state) {
    const row = find(state) || {};
    c.fields.forEach(function (f) { if (f.kind !== 'formula') { const v = row[f.key]; state[p + 'f_' + f.key] = isDate(f.kind) ? showDate(v) : f.kind === 'number' && v !== undefined && v !== '' ? show(num(v)) : v === undefined ? '' : v; } });
    state[p + 'mode'] = 'edit';
  });
  A['save' + n] = action(async function (api, input, state) {
    const row = {};
    let problem = '';
    c.fields.forEach(function (f) {
      if (f.kind === 'formula') return;
      let v = state[p + 'f_' + f.key];
      const empty = v === undefined || v === null || String(v).trim() === '';
      if (f.kind === 'number' && !empty) { const x = Number(String(v).trim().replace(/\s/g, '').replace(',', '.')); if (x !== x) problem = problem || T.badNumber + f.label; v = x; }
      if (isDate(f.kind) && !empty) { v = parseDate(v); if (!v) problem = problem || T.badDate + f.label; }
      if (typeof v === 'string') v = v.trim();
      row[f.key] = empty ? '' : v;
    });
    /* Basta un dato scritto dall'utente: nessun campo è obbligatorio da solo. */
    const typed = c.fields.filter(function (f) { return ['formula', 'date', 'time', 'choice', 'yesno', 'rating'].indexOf(f.kind) < 0; });
    if (!problem && typed.length && typed.every(function (f) { return row[f.key] === ''; })) problem = T.missing + (typed.filter(function (f) { return f.key === c.title; })[0] || typed[0]).label;
    state[p + 'msg'] = problem;
    if (problem) return;
    if (state[p + 'mode'] === 'edit') { state[c.key] = state[c.key].map(function (r) { return r.id === state[p + 'id'] ? Object.assign({}, r, row) : r; }); state[p + 'mode'] = 'view'; if (c.inline) emptyForm(c, state); return; }
    state[c.key] = (state[c.key] || []).concat([Object.assign({ id: newId() }, row)]);
    state[p + 'mode'] = '';
    emptyForm(c, state, true);
    await api.haptics.impact('light');
  });
  A['toggle' + n] = action(async function (api, input, state) {
    const id = input.id || state[p + 'id'];
    state[c.key] = (state[c.key] || []).map(function (r) { return r.id === id ? Object.assign({}, r, { done: !r.done }) : r; });
    await api.haptics.selection();
  });
  A['remove' + n] = action(async function (api, input, state) {
    if (!input.id && !state[p + 'sure']) { state[p + 'sure'] = true; state[p + 'msg'] = T.sure; return; }
    const id = input.id || state[p + 'id'];
    state[c.key] = (state[c.key] || []).filter(function (r) { return r.id !== id; });
    state[p + 'sure'] = false; state[p + 'msg'] = '';
    if (!input.id) state[p + 'mode'] = '';
  });
  A['audio' + n] = action(async function (api, input, state) { const row = find(state) || {}; if (row[input.field]) await api.audioPlayer.play(row[input.field]); });
  A['rec' + n] = action(async function (api, input, state) {
    if (input.on) { await api.audioRecorder.start(); state[p + 'rec'] = true; return; }
    const r = await api.audioRecorder.stop();
    state[p + 'rec'] = false;
    if (r) state[p + 'f_' + input.field] = (await api.files.save(newId(), r.uri)).uri;
  });
  A['photo' + n] = action(async function (api, input, state) { const f = await api.camera.takePhoto(); if (f) state[p + 'f_' + input.field] = (await api.files.save(newId(), f.fileUri || f.uri)).uri; });
  A['locate' + n] = action(async function (api, input, state) { const g = await api.location.getCurrentPosition(); state[p + 'f_' + input.field] = g.latitude.toFixed(5) + ', ' + g.longitude.toFixed(5); });
  A['map' + n] = action(async function (api, input, state) { const row = find(state) || {}; if (row[input.field]) await api.linking.openUrl('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(row[input.field])); });
  A['row' + n] = action(async function (api, input, state) { const row = find(state); if (row) await run(api, c.buttons[input.n], state, { list: c, values: fullRow(c, row, environment(state)) }); });
});

const ENGINES = {};
function put(g, state, values) { Object.keys(values).forEach(function (k) { state[g.p + k] = values[k]; }); }
function best(g, state, score) { if (score > num(state[g.p + 'best'])) state[g.p + 'best'] = score; }

ENGINES.timer = {
  start: function (g, state) { put(g, state, { on: false, step: -1, left: 0, end: 0, preset: g.presets.length ? '0' : '' }); this.draw(g, state); },
  plan: function (g, state) {
    const env = environment(state);
    if (g.presets.length) { const x = g.presets[num(state[g.p + 'preset'])] || g.presets[0]; return [{ name: x.label, ms: x.seconds * 1000 }]; }
    const out = [];
    const rounds = Math.min(100, Math.max(1, Math.round(num(calc(g.rounds, env)))));
    for (let r = 1; r <= rounds; r++) g.phases.forEach(function (f) { const ms = Math.round(num(calc(f.seconds, env)) * 1000); if (ms > 0) out.push({ name: f.name, ms: ms, round: rounds > 1 ? r + '/' + rounds : '' }); });
    return out;
  },
  draw: function (g, state) {
    const all = this.plan(g, state);
    const step = state[g.p + 'step'];
    const now = all[Math.max(0, step)] || { name: '', ms: 0 };
    const left = step < 0 ? now.ms : step >= all.length ? 0 : state[g.p + 'left'];
    const next = all[step + 1];
    /* Respirazione: il cerchio cresce inspirando, resta fermo trattenendo, si restringe espirando */
    const gone = now.ms ? 1 - left / now.ms : 0;
    const way = /inspir|inhal|breath?e? ?in|inala|einatm/i.test(now.name) ? 1 : /espir|exhal|breath?e? ?out|esala|expir|souffl|ausatm/i.test(now.name) ? -1 : 0;
    if (way) state[g.p + 'swell'] = Math.round(100 * (step < 0 ? 0 : way > 0 ? gone : 1 - gone)); else if (step < 0) state[g.p + 'swell'] = 0;
    put(g, state, { text: FN.clock(Math.ceil(left / 1000)), done: now.ms ? Math.round(1000 - 1000 * left / now.ms) / 10 : 0,
      name: step >= all.length && all.length ? T.finished : now.name || '', info: [now.round ? T.round + ' ' + now.round : '', step >= 0 && next && next.name ? T.next + ' ' + next.name : ''].filter(Boolean).join(' · '),
      button: state[g.p + 'on'] ? T.pause : step >= 0 && step < all.length ? T.resume : T.start });
  },
  go: async function (g, state, api) {
    const all = this.plan(g, state);
    let step = state[g.p + 'step'];
    if (state[g.p + 'on']) { put(g, state, { on: false, left: Math.max(0, state[g.p + 'end'] - Date.now()) }); return this.draw(g, state); }
    if (!all.length) { state._note = T.noTime; return; }
    if (step < 0 || step >= all.length) { step = 0; put(g, state, { step: 0, left: all[0].ms }); }
    put(g, state, { on: true, end: Date.now() + state[g.p + 'left'] });
    this.draw(g, state);
  },
  tick: async function (g, state, api) {
    if (!state[g.p + 'on']) return;
    const all = this.plan(g, state);
    let end = state[g.p + 'end'];
    let step = state[g.p + 'step'];
    let changed = false;
    while (step < all.length && Date.now() >= end) { step++; changed = true; if (step < all.length) end += all[step].ms; }
    put(g, state, { step: step, end: end, left: Math.max(0, end - Date.now()), on: step < all.length });
    this.draw(g, state);
    if (!changed) return;
    if (step < all.length) { await api.sound.play(g.sound || 'beep'); await api.haptics.impact('heavy'); }
    else { await api.haptics.notification('success'); if (g.do.length) await run(api, g.do, state); if (!g.do.some(function (e) { return e.act === 'sound' || e.act === 'say'; })) await api.sound.play('alarm'); }
  },
  reset: async function (g, state) { put(g, state, { on: false, step: -1 }); this.draw(g, state); }
};
ENGINES.stopwatch = {
  start: function (g, state) { put(g, state, { on: false, base: 0, since: 0, laps: [] }); this.draw(g, state); },
  total: function (g, state) { return state[g.p + 'base'] + (state[g.p + 'on'] ? Date.now() - state[g.p + 'since'] : 0); },
  time: function (ms) { return FN.clock(ms / 1000) + T.comma + Math.floor(ms / 100) % 10; },
  draw: function (g, state) { put(g, state, { text: this.time(this.total(g, state)), button: state[g.p + 'on'] ? T.pause : state[g.p + 'base'] ? T.resume : T.start }); },
  go: async function (g, state) { const t = this.total(g, state); put(g, state, { base: t, since: Date.now(), on: !state[g.p + 'on'] }); this.draw(g, state); },
  tick: async function (g, state) { this.draw(g, state); },
  lap: async function (g, state) {
    const t = this.total(g, state); const laps = state[g.p + 'laps'] || [];
    if (!t) return;
    state[g.p + 'laps'] = [{ id: newId(), title: T.lap + ' ' + (laps.length + 1), at: t, value: this.time(t - (laps[0] ? laps[0].at : 0)), sub: this.time(t) }].concat(laps);
  },
  reset: async function (g, state) { this.start(g, state); }
};
ENGINES.quiz = {
  start: function (g, state) { put(g, state, { mode: 'intro' }); this.draw(g, state); },
  pool: function (g, state) {
    if (!g.from) return g.questions;
    return (environment(state)[g.from] || []).filter(function (r) { return r[g.ask] && r[g.answer]; }).map(function (r) { return { q: String(r[g.ask]), a: String(r[g.answer]), wrong: [] }; });
  },
  begin: async function (g, state) {
    const pool = this.pool(g, state);
    if (pool.length < (g.from ? 2 : 1)) { state._note = T.addFirst; return; }
    put(g, state, { mode: 'play', score: 0, at: 0, asked: shuffle(pool).slice(0, g.count) });
    this.ask(g, state);
  },
  ask: function (g, state) {
    const q = state[g.p + 'asked'][state[g.p + 'at']];
    const others = q.wrong.length >= 1 ? q.wrong : this.pool(g, state).map(function (x) { return x.a; });
    const wrong = shuffle(others.filter(function (x, i) { return !same(x, q.a) && others.indexOf(x) === i; })).slice(0, 3);
    put(g, state, { options: shuffle(wrong.concat([q.a])), picked: '', say: '' });
    this.draw(g, state);
  },
  draw: function (g, state) {
    const mode = state[g.p + 'mode']; const asked = state[g.p + 'asked'] || []; const at = state[g.p + 'at'] || 0;
    const options = mode === 'play' ? state[g.p + 'options'] : [];
    const picked = state[g.p + 'picked']; const right = mode === 'play' ? asked[at].a : '';
    for (let i = 0; i < 4; i++) { const o = options[i]; put(g, state, Object.fromEntries([['has' + i, o !== undefined], ['o' + i, o === undefined ? '' : (picked && same(o, right) ? '✅ ' : picked && same(o, picked) ? '❌ ' : '') + o]])); }
    put(g, state, { intro: mode === 'intro', play: mode === 'play', end: mode === 'end', q: mode === 'play' ? asked[at].q : '', step: mode === 'play' ? (at + 1) + ' / ' + asked.length : '', points: T.score + ': ' + (state[g.p + 'score'] || 0), answered: !!picked,
      result: mode === 'end' ? state[g.p + 'score'] + ' / ' + asked.length : '', bestText: state[g.p + 'best'] ? T.best + ': ' + state[g.p + 'best'] : '' });
  },
  pick: async function (g, state, api, input) {
    if (state[g.p + 'mode'] !== 'play' || state[g.p + 'picked']) return;
    const right = state[g.p + 'asked'][state[g.p + 'at']].a; const o = state[g.p + 'options'][input.i];
    if (o === undefined) return;
    const good = same(o, right);
    put(g, state, { picked: o, score: state[g.p + 'score'] + (good ? 1 : 0), say: good ? T.right : T.wrong + ' ' + right });
    this.draw(g, state);
    await api.haptics.notification(good ? 'success' : 'error'); await api.sound.play(good ? 'success' : 'error');
  },
  next: async function (g, state) {
    if (!state[g.p + 'picked']) return;
    if (state[g.p + 'at'] + 1 < state[g.p + 'asked'].length) { state[g.p + 'at']++; return this.ask(g, state); }
    best(g, state, state[g.p + 'score']); put(g, state, { mode: 'end' }); this.draw(g, state);
  }
};
function plain(s) { return String(s).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
ENGINES.hangman = {
  start: function (g, state) { const last = state[g.p + 'word']; const w = FN.pick.apply(null, g.words.filter(function (x) { return g.words.length < 2 || x.word !== last; })); put(g, state, { word: w.word, hint: w.hint || '', used: [], over: false }); this.draw(g, state); },
  draw: function (g, state) {
    const used = state[g.p + 'used']; const word = plain(state[g.p + 'word']);
    const missed = used.filter(function (l) { return word.indexOf(l) < 0; }).length;
    const won = word.split('').every(function (l) { return WORDS.indexOf(l) < 0 || used.indexOf(l) >= 0; });
    const lost = missed >= 7;
    put(g, state, { shown: state[g.p + 'word'].split('').map(function (l, i) { return WORDS.indexOf(word[i]) < 0 || used.indexOf(word[i]) >= 0 || lost ? l.toUpperCase() : '_'; }).join(' '),
      lives: '❤️❤️❤️❤️❤️❤️❤️'.slice(0, 2 * (7 - missed)) + '🖤🖤🖤🖤🖤🖤🖤'.slice(0, 2 * missed), over: won || lost, say: won ? T.won : lost ? T.lost + ' ' + state[g.p + 'word'] : state[g.p + 'hint'] });
    WORDS.forEach(function (l) { state[g.p + 'k' + l] = used.indexOf(l) >= 0 ? '·' : l; });
  },
  pick: async function (g, state, api, input) {
    if (state[g.p + 'over'] || state[g.p + 'used'].indexOf(input.i) >= 0) return;
    state[g.p + 'used'] = state[g.p + 'used'].concat([input.i]);
    this.draw(g, state);
    await api.haptics.selection();
    if (state[g.p + 'over']) await api.sound.play(state[g.p + 'say'] === T.won ? 'success' : 'error');
  },
  begin: async function (g, state) { this.start(g, state); }
};
ENGINES.board = {
  start: function (g, state) { put(g, state, { cells: Array(g.rows * g.cols).fill(''), turn: 0, over: false }); this.draw(g, state); },
  line: function (g, cells, mark) {
    for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) for (const d of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      let k = 0;
      while (k < g.need) { const y = r + d[0] * k; const x = c + d[1] * k; if (y < 0 || x < 0 || y >= g.rows || x >= g.cols || cells[y * g.cols + x] !== mark) break; k++; }
      if (k === g.need) return true;
    }
    return false;
  },
  drop: function (g, cells, i) {
    if (!g.drop) return cells[i] ? -1 : i;
    for (let y = g.rows - 1; y >= 0; y--) { const at = y * g.cols + i % g.cols; if (!cells[at]) return at; }
    return -1;
  },
  play: function (g, state, i) {
    const cells = state[g.p + 'cells'].slice(); const at = this.drop(g, cells, i);
    if (at < 0 || state[g.p + 'over']) return false;
    const turn = state[g.p + 'turn'];
    cells[at] = g.marks[turn];
    const won = this.line(g, cells, g.marks[turn]); const full = cells.every(Boolean);
    if (won) state[g.p + 'w' + turn] = num(state[g.p + 'w' + turn]) + 1;
    put(g, state, { cells: cells, over: won || full, winner: won ? turn : -1, turn: won || full ? turn : 1 - turn });
    return true;
  },
  think: function (g, state) {
    const cells = state[g.p + 'cells']; const me = this;
    const free = cells.map(function (c, i) { return i; }).filter(function (i) { return !cells[i] && me.drop(g, cells, i) === i; });
    const wins = function (mark) { return free.filter(function (i) { const t = cells.slice(); t[i] = mark; return me.line(g, t, mark); })[0]; };
    const middle = shuffle(free).sort(function (a, b) { const far = function (i) { return Math.abs(i % g.cols - (g.cols - 1) / 2) + (g.drop ? 0 : Math.abs(Math.floor(i / g.cols) - (g.rows - 1) / 2)); }; return far(a) - far(b); })[0];
    const win = wins(g.marks[1]); const stop = wins(g.marks[0]);
    return win !== undefined ? win : stop !== undefined ? stop : middle;
  },
  draw: function (g, state) {
    state[g.p + 'cells'].forEach(function (c, i) { state[g.p + 'c' + i] = c || ' '; });
    const name = function (n) { return g.computer ? (n ? T.phone : T.you) : g.marks[n]; };
    put(g, state, { say: state[g.p + 'over'] ? (state[g.p + 'winner'] >= 0 ? T.wins + ' ' + name(state[g.p + 'winner']) + ' 🎉' : T.draw) : T.turn + ' ' + name(state[g.p + 'turn']),
      score: name(0) + ' ' + num(state[g.p + 'w0']) + '  –  ' + num(state[g.p + 'w1']) + ' ' + name(1) });
  },
  pick: async function (g, state, api, input) {
    if (!this.play(g, state, input.i)) return;
    if (g.computer && !state[g.p + 'over']) this.play(g, state, this.think(g, state));
    this.draw(g, state);
    await api.haptics.impact('light');
    if (state[g.p + 'over']) await api.sound.play(state[g.p + 'winner'] >= 0 ? 'success' : 'buzzer');
  },
  begin: async function (g, state) { this.start(g, state); }
};
ENGINES.memory = {
  start: function (g, state) {
    // Le foto dell'utente prendono il posto degli emoji, che restano a completare le coppie
    const mine = g.photo ? shuffle((state[g.photo.list] || []).map(function (r) { return r[g.photo.field]; }).filter(Boolean)).slice(0, g.cards.length) : [];
    const faces = mine.concat(g.cards.slice(mine.length));
    put(g, state, { mine: mine, cards: shuffle(faces.concat(faces)), open: [], found: [], moves: 0 }); this.draw(g, state);
  },
  draw: function (g, state) {
    const cards = state[g.p + 'cards']; const found = state[g.p + 'found'];
    cards.forEach(function (c, i) { state[g.p + 'c' + i] = found.indexOf(i) >= 0 || state[g.p + 'open'].indexOf(i) >= 0 ? c : '❔'; if (g.photo) state[g.p + 'v' + i] = state[g.p + 'c' + i] !== '❔' && (state[g.p + 'mine'] || []).indexOf(c) >= 0 ? c : ''; });
    const over = found.length === cards.length;
    put(g, state, { over: over, say: over ? T.won : T.moves + ': ' + state[g.p + 'moves'], score: state[g.p + 'best'] ? T.best + ': ' + state[g.p + 'best'] : '' });
  },
  pick: async function (g, state, api, input) {
    let open = state[g.p + 'open'].length === 2 ? [] : state[g.p + 'open'].slice();
    if (open.indexOf(input.i) >= 0 || state[g.p + 'found'].indexOf(input.i) >= 0) return;
    open.push(input.i);
    const cards = state[g.p + 'cards'];
    if (open.length === 2) { state[g.p + 'moves']++; if (cards[open[0]] === cards[open[1]]) { state[g.p + 'found'] = state[g.p + 'found'].concat(open); open = []; await api.sound.play('coin'); } }
    state[g.p + 'open'] = open;
    if (state[g.p + 'found'].length === cards.length) { const b = num(state[g.p + 'best']); if (!b || state[g.p + 'moves'] < b) state[g.p + 'best'] = state[g.p + 'moves']; await api.sound.play('success'); }
    this.draw(g, state);
  },
  begin: async function (g, state) { this.start(g, state); }
};
ENGINES.keypad = {
  start: function (g, state) { put(g, state, { now: '', before: '', fresh: false }); this.draw(g, state); },
  draw: function (g, state) { state[g.p + 'text'] = state[g.p + 'now'] || '0'; },
  value: function (t) { return calc(t.replace(/,/g, '.').replace(/−/g, '-').replace(/%/g, '*0.01'), {}); },
  pick: async function (g, state, api, input) {
    const k = input.i; let now = state[g.p + 'now']; const op = '+−×÷'.indexOf(k) >= 0;
    if (k === 'C') { now = ''; state[g.p + 'before'] = ''; }
    else if (k === '⌫') now = state[g.p + 'fresh'] ? '' : now.slice(0, -1);
    else if (k === '=') {
      if (!now) return;
      let text = now.replace(/[+−×÷,.(]+$/, '');
      while (text.split('(').length > text.split(')').length) text += ')';
      let v;
      try { v = this.value(text); } catch (e) { v = NaN; }
      put(g, state, { before: text + ' =', now: isFinite(v) ? String(Math.round(v * 1e10) / 1e10).replace('.', T.comma) : '', fresh: true });
      if (!isFinite(v)) state[g.p + 'before'] = T.badMath;
      return this.draw(g, state);
    }
    else {
      if (state[g.p + 'fresh'] && !op && k !== '%') now = '';
      if (op) { if (!now && k !== '−') return; now = now.replace(/[+−×÷]+$/, '') + k; }
      else if (k === '( )') { const open = now.split('(').length - now.split(')').length; now += open > 0 && /[\d)%]$/.test(now) ? ')' : /[\d)%]$/.test(now) ? '×(' : '('; }
      else if (k === T.comma) { if (/[,.]\d*$/.test(now)) return; now += /\d$/.test(now) ? k : '0' + k; }
      else if (k === '%') { if (!/[\d)]$/.test(now)) return; now += '%'; }
      else now = now.replace(/(^|[^\d,.])0$/, '$1') + (/[)%]$/.test(now) ? '×' : '') + k;
    }
    put(g, state, { now: now, fresh: false });
    this.draw(g, state);
  }
};
APP.engines.forEach(function (g, n) {
  const engine = ENGINES[g.type];
  ['go', 'tick', 'reset', 'lap', 'begin', 'pick', 'next'].forEach(function (name) {
    if (engine[name]) A[name + n] = action(async function (api, input, state) { await engine[name](g, state, api, input); }, name === 'tick');
  });
});
module.exports = { actions: A };
`}`;
