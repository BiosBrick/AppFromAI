/**
 * Formule dei blocchi: un piccolo linguaggio interpretato, senza eval.
 * Il sorgente è una stringa perché finisce dentro ogni app creata; lo stesso codice
 * controlla le formule qui, prima che l'app esista.
 */
export const EXPRESSION_SOURCE = String.raw`
function num(v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v === null || v === undefined || v === '') return 0;
  const n = Number(String(v).trim().replace(',', '.'));
  return n === n ? n : 0;
}
function isIso(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v); }
/* "2027-06-16T21:00": per contare i giorni basta la data. */
function dayOf(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}[T ]\d/.test(v) ? v.slice(0, 10) : v; }
function dayNumber(v) { const p = String(v).split('-'); return Math.round(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])) / 86400000); }
function isoOf(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function todayIso() { return isoOf(new Date()); }
const FN = {
  if: function (c, a, b) { return c ? a : b; },
  min: function () { return Math.min.apply(null, [].slice.call(arguments).map(num)); },
  max: function () { return Math.max.apply(null, [].slice.call(arguments).map(num)); },
  round: function (x, d) { const k = Math.pow(10, num(d)); return Math.round((num(x) + 1e-9) * k) / k; },
  floor: function (x) { return Math.floor(num(x)); },
  ceil: function (x) { return Math.ceil(num(x)); },
  abs: function (x) { return Math.abs(num(x)); },
  sqrt: function (x) { return Math.sqrt(num(x)); },
  pow: function (a, b) { return Math.pow(num(a), num(b)); },
  log: function (x) { return Math.log(num(x)); },
  ln: function (x) { return Math.log(num(x)); },
  log10: function (x) { return Math.log(num(x)) / Math.LN10; },
  exp: function (x) { return Math.exp(num(x)); },
  sin: function (x) { return Math.sin(num(x)); },
  cos: function (x) { return Math.cos(num(x)); },
  tan: function (x) { return Math.tan(num(x)); },
  random: function (a, b) { if (a === undefined) return Math.random(); if (b === undefined) { b = a; a = 1; } return Math.floor(num(a) + Math.random() * (num(b) - num(a) + 1)); },
  today: function () { return todayIso(); },
  days: function (a, b) { a = dayOf(a); b = dayOf(b); if (!isIso(a)) return 0; if (b === undefined) return dayNumber(a) - dayNumber(todayIso()); return isIso(b) ? dayNumber(b) - dayNumber(a) : 0; },
  /* Quanto manca a una data, in ore e minuti oltre ai giorni interi: "12 giorni, 5 ore, 20 minuti". */
  daysleft: function (a) { return Math.floor(Math.max(0, msTo(a)) / 86400000); },
  hoursleft: function (a) { return Math.floor(Math.max(0, msTo(a)) / 3600000) % 24; },
  minutesleft: function (a) { return Math.floor(Math.max(0, msTo(a)) / 60000) % 60; },
  /* Metri fra due posizioni "lat, lng". */
  distance: function (a, b) { const p = String(a).split(',').map(Number), q = String(b).split(',').map(Number); if (p.length < 2 || q.length < 2 || p.concat(q).some(isNaN)) return 0; const r = Math.PI / 180, s = Math.sin((q[0] - p[0]) * r / 2), t = Math.sin((q[1] - p[1]) * r / 2); return Math.round(12742000 * Math.asin(Math.sqrt(s * s + Math.cos(p[0] * r) * Math.cos(q[0] * r) * t * t))); },
  years: function (a) { if (!isIso(a)) return 0; const t = todayIso(); return Number(t.slice(0, 4)) - Number(a.slice(0, 4)) - (t.slice(5) < a.slice(5) ? 1 : 0); },
  adddays: function (a, n) { const d = isIso(a) ? new Date(Number(a.slice(0, 4)), Number(a.slice(5, 7)) - 1, Number(a.slice(8)) + Math.round(num(n))) : new Date(); return isoOf(d); },
  hour: function () { return new Date().getHours(); },
  weekday: function (a) { const d = isIso(a) ? new Date(Number(a.slice(0, 4)), Number(a.slice(5, 7)) - 1, Number(a.slice(8))) : new Date(); return d.getDay() || 7; },
  year: function (a) { return isIso(a) ? Number(a.slice(0, 4)) : new Date().getFullYear(); },
  date: function (a, m, d) {
    if (d !== undefined) return isoOf(new Date(num(a), num(m) - 1, num(d)));
    if (a === undefined || a === '') return todayIso();
    const p = /^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})$/.exec(String(a));
    return p ? isoOf(new Date(Number(p[3]), Number(p[2]) - 1, Number(p[1]))) : dayOf(a);
  },
  month: function (a) { return isIso(a) ? Number(a.slice(5, 7)) : new Date().getMonth() + 1; },
  length: function (s) { return String(s === undefined || s === null ? '' : s).length; },
  contains: function (s, x) { return String(s).toLowerCase().indexOf(String(x).toLowerCase()) >= 0; },
  nth: function () { const n = Math.round(num(arguments[arguments.length - 1])); return n >= 1 && n < arguments.length ? arguments[n - 1] : ''; },
  pick: function () { return arguments[Math.floor(Math.random() * arguments.length)]; },
  sum: function () { return [].slice.call(arguments).reduce(function (t, v) { return t + num(v); }, 0); },
  avg: function () { return arguments.length ? [].slice.call(arguments).reduce(function (t, v) { return t + num(v); }, 0) / arguments.length : 0; },
  count: function (v) { return Array.isArray(v) ? v.length : truthy(v) ? 1 : 0; },
  last: function () { return arguments[arguments.length - 1]; },
  first: function (a) { return a; },
  list: function () { return [].slice.call(arguments).join(', '); },
  fixed: function (x, d) { return num(x).toFixed(Math.min(10, Math.max(0, num(d)))); },
  password: function (n, symbols, digits) {
    const chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ' + (digits === undefined || truthy(digits) ? '23456789' : '') + (truthy(symbols) ? '!@#$%&*?-_+=' : '');
    let out = '';
    for (let i = 0; i < Math.min(128, Math.max(1, num(n))); i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  },
  time: function () { const d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); },
  now: function () { return Date.now() / 1000; },
  since: function (t) { return num(t) > 0 ? Date.now() / 1000 - num(t) : 0; },
  installment: function (amount, rate, months) { const n = num(months); const r = (num(rate) < 0.3 ? num(rate) * 100 : num(rate)) / 1200; return n <= 0 ? 0 : r === 0 ? num(amount) / n : num(amount) * r / (1 - Math.pow(1 + r, -n)); },
  clock: function (s) { const t = Math.max(0, Math.floor(num(s))); const h = Math.floor(t / 3600); const two = function (v) { return ('0' + v).slice(-2); }; return (h ? h + ':' : '') + two(Math.floor(t / 60) % 60) + ':' + two(t % 60); },
  letter: function (s, n) { return String(s).charAt(num(n) - 1); },
  repeat: function (s, n) { return num(n) > 0 ? String(s).repeat(Math.min(200, Math.floor(num(n)))) : ''; },
  monthname: function (a) { return isIso(a) ? a.slice(5, 7) + '/' + a.slice(2, 4) : ''; },
  upper: function (s) { return String(s).toUpperCase(); },
  lower: function (s) { return String(s).toLowerCase(); }
};
/* Queste funzioni, applicate a una raccolta, leggono tutte le sue righe: sum(spese.importo, tipo == 'casa'). */
/* Una data accanto a un testo si legge come 14/02/2026. */
function joined(v, other) { return v === undefined ? '' : isIso(v) && !isIso(other) && other !== '' ? v.slice(8, 10) + '/' + v.slice(5, 7) + '/' + v.slice(0, 4) : String(v); }
function msTo(a) { const at = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?/.exec(String(a)); return at ? new Date(Number(at[1]), Number(at[2]) - 1, Number(at[3]), Number(at[4] || 0), Number(at[5] || 0)).getTime() - Date.now() : 0; }
const OVER_ROWS = ['sum', 'avg', 'count', 'min', 'max', 'last', 'first', 'list', 'pick', 'nth'];
function overRows(name, args, heads) {
  return function (env) {
    const head = args.length ? heads.filter(function (h) { return Array.isArray(look(env, h)); })[0] : undefined;
    if (head !== undefined && name === 'nth') { const row = look(env, head)[Math.round(num(args[1] ? args[1](env) : 1)) - 1]; if (!row) return ''; const mine = {}; mine[head] = row; return args[0](Object.assign({}, env, row, mine)); }
    if (head === undefined) return FN[name].apply(null, args.map(function (a) { return a(env); }));
    const values = [];
    look(env, head).forEach(function (row) {
      const own = {}; own[head] = row;
      const local = Object.assign({}, env, row, own);
      if (args[1] && !truthy(args[1](local))) return;
      const v = args[0](local);
      if (name === 'count' || (v !== undefined && v !== null && v !== '')) values.push(v);
    });
    if (name === 'count') return values.filter(function (v) { return !(v === undefined || v === null || v === false || v === ''); }).length;
    if (!values.length) return name === 'list' || name === 'pick' || name === 'last' || name === 'first' ? '' : 0;
    if ((name === 'min' || name === 'max') && isIso(values[0])) { values.sort(); return name === 'min' ? values[0] : values[values.length - 1]; }
    return FN[name].apply(null, values);
  };
}
function lex(source) {
  const s = String(source);
  const out = [];
  const digit = function (c) { return c >= '0' && c <= '9'; };
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === ' ' || c === '\n' || c === '\t' || c === '{' || c === '}') { i++; continue; }
    let j = i;
    if (digit(c) || (c === '.' && digit(s[i + 1] || ''))) {
      while (j < s.length && (digit(s[j]) || s[j] === '.')) j++;
      out.push({ t: 'n', v: Number(s.slice(i, j)) });
    } else if (c === '\u0027' || c === '\u0022') {
      /* In 'C'è posto' il secondo apice è un apostrofo: chiude solo se dopo c'è un segno o la fine. */
      j = s.indexOf(c, i + 1);
      while (j >= 0 && !/^\s*($|[,)+\-*\u002f=!<>?:&|%}]|(and|or)\b)/.test(s.slice(j + 1)) && s.indexOf(c, j + 1) >= 0) j = s.indexOf(c, j + 1);
      if (j < 0) throw new Error('a text is not closed');
      out.push({ t: 's', v: s.slice(i + 1, j).replace(/\\(['\u0022])/g, '$1').replace(/''/g, '\u0027') });
      j++;
    } else if (/[A-Za-z_\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u00ff]/.test(c)) {
      while (j < s.length && /[A-Za-z0-9_.\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u00ff]/.test(s[j])) j++;
      const word = s.slice(i, j).replace(/^(Math|state|input|item|data|timer)\./, '');
      const low = word.toLowerCase();
      if (low === 'and') out.push({ t: 'o', v: '&&' });
      else if (low === 'or') out.push({ t: 'o', v: '||' });
      else if (low === 'not') out.push({ t: 'o', v: '!' });
      else if (low === 'true' || low === 'false') out.push({ t: 'n', v: low === 'true' });
      else if (low === 'pi') out.push({ t: 'n', v: Math.PI });
      else out.push({ t: 'i', v: word });
    } else {
      const three = s.slice(i, i + 3);
      const two = s.slice(i, i + 2);
      let op = c;
      if (three === '===' || three === '!==') { op = three.slice(0, 2); j = i + 3; }
      else if (['==', '!=', '<=', '>=', '&&', '||', '**'].indexOf(two) >= 0) { op = two === '**' ? '^' : two; j = i + 2; }
      else { j = i + 1; if (c === '=') op = '=='; if (c === '\u00d7') op = '*'; if (c === '\u00f7') op = '\u002f'; }
      if (['+', '-', '*', '\u002f', '%', '^', '<', '>', '!', '?', ':', '(', ')', ',', '==', '!=', '<=', '>=', '&&', '||'].indexOf(op) < 0) throw new Error('unexpected character ' + c);
      out.push({ t: 'o', v: op });
    }
    i = j;
  }
  return out;
}
function yesNo(v) { const s = String(v).trim().toLowerCase(); return ['true', 'yes', 'sì', 'si', 'oui', 'ja', 'on', '1'].indexOf(s) >= 0; }
function same(a, b) {
  if (typeof a === 'boolean' && typeof b === 'string') return a === yesNo(b);
  if (typeof b === 'boolean' && typeof a === 'string') return b === yesNo(a);
  if (typeof a === 'string' && typeof b === 'string') return a.trim().toLowerCase() === b.trim().toLowerCase();
  if (typeof a === 'string' || typeof b === 'string') { const x = String(a === undefined || a === null ? '' : a); const y = String(b === undefined || b === null ? '' : b); return x === y || (x !== '' && y !== '' && Number(x) === Number(y)); }
  return num(a) === num(b);
}
function look(env, name) {
  if (Object.prototype.hasOwnProperty.call(env, name)) return env[name];
  const dot = name.indexOf('.');
  if (dot > 0) {
    const base = look(env, name.slice(0, dot));
    const field = name.slice(dot + 1);
    if (Array.isArray(base)) return field === 'length' || field === 'count' ? base.length : undefined;
    return base && typeof base === 'object' ? look(base, field) : undefined;
  }
  const low = name.toLowerCase();
  const key = Object.keys(env).filter(function (k) { return k.toLowerCase() === low; })[0];
  return key === undefined ? undefined : env[key];
}
function parse(source) {
  /* "durata - days(ultima)" intende i giorni passati, non quelli che mancano. */
  /* La rata vuole i mesi: "installment(a, tasso, anni) * 12" è la stessa svista scritta in due modi. */
  const list = lex(String(source).replace(/(installment\([^(),]+,[^(),]+,\s*\w*(?:year|ann[iou]|jahr)\w*)\s*\)(\s*\*\s*12(?!\s*\*|\d))?/gi, '$1 * 12)').replace(/days\(\s*(\w*(?:birth|nascit|nacim|naiss|geburt)\w*)\s*\)/gi, 'abs(days($1))').replace(/now\(\)\s*-\s*([A-Za-z_]\w*)/g, 'since($1)').replace(/([\w)]\s*-\s*)days\(\s*([\w.]+)\s*\)/g, '$1days($2, today())'));
  const names = [];
  let loose = []; // nomi non ancora consumati da una funzione che legge le righe
  const pairs = [];
  let at = 0;
  const is = function (v) { return at < list.length && list[at].t === 'o' && list[at].v === v; };
  const need = function (v) { if (v === ')' && at >= list.length) return; if (!is(v)) throw new Error('expected ' + v); at++; };
  function primary() {
    const k = list[at];
    if (!k) throw new Error('the formula is incomplete');
    if (is('(')) { at++; const e = ternary(); need(')'); return e; }
    at++;
    if (k.t === 'n' || k.t === 's') { const f = function () { return k.v; }; if (k.t === 's') f.text = k.v; return f; }
    if (k.t !== 'i') throw new Error('unexpected ' + k.v);
    if (is('(')) {
      const fn = FN[k.v.toLowerCase()];
      if (typeof fn !== 'function') throw new Error('unknown function ' + k.v);
      at++;
      const args = [];
      const from = loose.length; let first = -1;
      while (!is(')') && at < list.length) { args.push(ternary()); if (first < 0) first = loose.length; if (is(',')) at++; else if (!is(')') && at < list.length) throw new Error('expected )'); }
      at++;
      const low = k.v.toLowerCase();
      if (low === 'if' && args.length > 3) throw new Error('if takes 3 values: for more cases write if(a, b, if(c, d, e))');
      if (OVER_ROWS.indexOf(low) >= 0) {
        /* max(0, totale - sum(righe.x)) confronta due numeri: solo il primo valore dice se si leggono le righe. */
        const heads = loose.slice(from, low === 'min' || low === 'max' ? Math.max(first, from) : undefined).map(function (n) { return n.split('.')[0]; });
        if (low !== 'min' && low !== 'max' || args.length < 3) loose = loose.slice(0, from);
        return overRows(low, args, heads);
      }
      return function (env) { return fn.apply(null, args.map(function (a) { return a(env); })); };
    }
    names.push(k.v); loose.push(k.v);
    const get = function (env) { return look(env, k.v); };
    get.key = k.v;
    return get;
  }
  function power() { const a = primary(); if (!is('^')) return a; at++; const b = unary(); return function (env) { return Math.pow(num(a(env)), num(b(env))); }; }
  function unary() {
    if (is('-')) { at++; const a = unary(); return function (env) { return -num(a(env)); }; }
    if (is('+')) { at++; return unary(); }
    if (is('!')) { at++; const a = unary(); return function (env) { return !truthy(a(env)); }; }
    return power();
  }
  function binary(ops, next, join) {
    return function () {
      let a = next();
      while (at < list.length && list[at].t === 'o' && ops.indexOf(list[at].v) >= 0) { const op = list[at].v; at++; a = join(op, a, next()); }
      return a;
    };
  }
  const product = binary(['*', '\u002f', '%'], unary, function (op, a, b) {
    return function (env) { const x = num(a(env)); const y = num(b(env)); return op === '*' ? x * y : op === '%' ? x % y : x / y; };
  });
  const sum = binary(['+', '-'], product, function (op, a, b) {
    return function (env) {
      const x = a(env); const y = b(env);
      if (op === '-') return isIso(x) && isIso(y) ? dayNumber(x) - dayNumber(y) : num(x) - num(y);
      const text = function (v) { return typeof v === 'string' && v.trim() !== '' && Number(v.replace(',', '.')) !== Number(v.replace(',', '.')); };
      return text(x) || text(y) ? joined(x, y) + joined(y, x) : num(x) + num(y);
    };
  });
  const compare = binary(['==', '!=', '<', '>', '<=', '>='], sum, function (op, a, b) {
    if (a.key && b.text !== undefined) pairs.push([a.key, b.text]);
    if (b.key && a.text !== undefined) pairs.push([b.key, a.text]);
    return function (env) {
      const x = a(env); const y = b(env);
      if (op === '==') return same(x, y);
      if (op === '!=') return !same(x, y);
      const dates = isIso(x) && isIso(y);
      const p = dates ? x : num(x); const q = dates ? y : num(y);
      return op === '<' ? p < q : op === '>' ? p > q : op === '<=' ? p <= q : p >= q;
    };
  });
  const both = binary(['&&'], compare, function (op, a, b) { return function (env) { return truthy(a(env)) && truthy(b(env)); }; });
  const either = binary(['||'], both, function (op, a, b) { return function (env) { return truthy(a(env)) || truthy(b(env)); }; });
  function ternary() {
    const c = either();
    if (!is('?')) return c;
    at++;
    const a = ternary();
    need(':');
    const b = ternary();
    return function (env) { return truthy(c(env)) ? a(env) : b(env); };
  }
  const run = ternary();
  while (is(')')) at++;
  if (at < list.length) throw new Error('unexpected ' + list[at].v);
  return { run: run, names: names, pairs: pairs };
}
function truthy(v) { return !(v === undefined || v === null || v === false || v === 0 || v === '' || v === 'false' || v === '0'); }
const PARSED = {};
function calc(source, env) {
  const key = String(source);
  if (!PARSED[key]) PARSED[key] = parse(key);
  return PARSED[key].run(env);
}
`;

type Parsed = { names: string[]; pairs: [string, string][] };
type Language = {
  parse: (source: string) => Parsed;
  calc: (source: string, env: Record<string, unknown>) => unknown;
};
let language: Language | undefined;

export function expressions(): Language {
  language ??= new Function(`${EXPRESSION_SOURCE}\nreturn { parse: parse, calc: calc };`)() as Language;
  return language;
}
