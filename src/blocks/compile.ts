import type { GeneratedModulePayload, MotherPermission } from '../types/generatedModule';
import type { UiNode, UiTheme } from '../types/uiNodes';
import { LOOPING_SOUNDS, noteFrequency, SOUND_NAMES } from '../capabilities/soundSynth';
import { ARCADE_KINDS, ARCADE_SOURCE } from './arcade';
import { expressions } from './expression';
import { SPEC_MARK } from './mark';
import { RUNTIME_SOURCE } from './runtime';
import { textsFor } from './texts';

/**
 * Compositore: trasforma la scheda scritta dal modello in un'app completa.
 * Corregge da solo le sviste senza ambiguità e segnala le altre, che tornano al modello.
 */
type Raw = Record<string, unknown>;
type Part = string | { e: string };
type Field = { key: string; label: string; kind: string; options: string[]; formula?: string; unit?: string; value?: unknown };
type List = {
  key: string;
  /** Secondo elenco sugli stessi dati di "key": il nome con cui lo chiama il modello. */
  twin?: string; p: string; fields: Field[]; title: string; value?: string; sort?: string; desc?: boolean; where?: string;
  checkable: boolean; inline: boolean; filter?: string; filterKey: string; searchKey: string; start: Raw[]; buttons: Raw[][];
};
/** `doubts`: l'app funziona, ma qualcosa probabilmente non è come l'utente se l'aspetta. */
export type CompileResult = { ok: true; module: GeneratedModulePayload; doubts: string[] } | { ok: false; problem: string };

/** Nomi parlanti per il modello, tipo interno per il motore. */
const ALIASES: Record<string, Raw> = {
  tic_tac_toe: { type: 'board', game: 'tictactoe' }, connect_four: { type: 'board', game: 'connect4' }, memory_pairs: { type: 'board', game: 'memory' }, drawing_board: { type: 'arcade', kind: 'draw', hero: '🎨' },
};
/** Versi che il sintetizzatore non sa fare: li dice la voce del telefono. */
const VERSES: [RegExp, string, string][] = [
  [/^(bark|dog|woof|cane|bau)/i, 'Bau bau!', 'Woof woof!'], [/^(meow|cat|gatto|miao)/i, 'Miaaao!', 'Meow!'], [/^(moo|cow|mucca|muu)/i, 'Muuuu!', 'Mooo!'], [/^(oink|pig|maiale)/i, 'Oink oink!', 'Oink oink!'],
  [/^(baa|sheep|pecora|bee)$/i, 'Beeee!', 'Baaaa!'], [/^(quack|duck|papera|anatra)/i, 'Qua qua!', 'Quack quack!'], [/^(roar|lion|leone)/i, 'Roaaar!', 'Roaaar!'], [/^(ribbit|croak|frog|rana)/i, 'Cra cra!', 'Ribbit!'],
  [/^(neigh|horse|cavallo)/i, 'Hiiii!', 'Neigh!'], [/^(cluck|hen|chicken|gallina)/i, 'Coccodè!', 'Cluck cluck!'], [/^(cock|rooster|gallo)/i, 'Chicchirichì!', 'Cock-a-doodle-doo!'],
];
const asList = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter((x): x is Raw => Boolean(x) && typeof x === 'object') : []);
const asText = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' || typeof v === 'boolean' ? String(v) : '');
const CLOCK_LABEL = /^((ora|orario)( d\S+ .*)?|a che ora|time|hour|hora|heure|uhrzeit)$/i;
const unquoted = (v: unknown): string => asText(v).replace(/^\{+([^{}]*)\}+$/, '$1').trim();
const asTexts = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.map(asText).filter(Boolean))] : []);
/** "🍎🚗" → ["🍎", "🚗"]: unisce a ogni simbolo varianti, toni di pelle e sequenze composte. */
const emojisOf = (v: unknown, repeated = false): string[] => {
  const out: string[] = [];
  let glue = false;
  for (const c of Array.from(Array.isArray(v) ? v.map(asText).join('') : asText(v))) {
    const code = c.codePointAt(0) ?? 0;
    const extends_ = code === 0xfe0f || code === 0x200d || code === 0x20e3 || (code >= 0x1f3fb && code <= 0x1f3ff);
    if ((extends_ || glue) && out.length > 0) out[out.length - 1] += c;
    else if (code > 0x2000) out.push(c);
    glue = code === 0x200d;
  }
  return repeated ? out : [...new Set(out)];
};
const keyOf = (v: unknown): string => {
  const s = asText(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
  return /^\d/.test(s) ? `n${s}` : s;
};
const clamp = (v: unknown, min: number, max: number, or: number) => {
  const n = Number(v);
  return Number.isFinite(n) && v !== '' && v != null ? Math.min(max, Math.max(min, n)) : or;
};

function mix(hex: string, other: string, amount: number): string {
  const channel = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(channel(hex, i) * (1 - amount) + channel(other, i) * amount).toString(16).padStart(2, '0')).join('');
}
function luminance(hex: string): number {
  return [0.299, 0.587, 0.114].reduce((t, w, i) => t + w * parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16), 0);
}
function themeFrom(color: string): UiTheme {
  // Un colore scuro sparirebbe sullo sfondo scuro.
  const primary = luminance(color) < 90 ? mix(color, '#ffffff', 0.4) : color;
  return { bg: mix(primary, '#080b12', 0.93), surface: mix(primary, '#10151f', 0.86), border: mix(primary, '#1d2433', 0.72), primary, text: '#f4f6fb', muted: mix(primary, '#9aa5b8', 0.8) };
}

/** `salvage`: toglie i pezzi secondari sbagliati invece di rifiutare tutta l'app. */
export function compileSpec(raw: unknown, opts: { language?: string; salvage?: boolean } = {}): CompileResult {
  const spec = (raw ?? {}) as Raw;
  const T = textsFor(opts.language);
  const problems: string[] = [];
  const problem = (text: string) => { if (!problems.includes(text)) problems.push(text); };
  const doubts: string[] = [];
  const permissions = new Set<MotherPermission>(['storage']);
  const { parse } = expressions();

  const name = asText(spec.name).slice(0, 40) || 'App';
  const color = /^#[0-9a-fA-F]{6}$/.test(asText(spec.color)) ? asText(spec.color) : '#6366f1';
  const icon = asText(spec.icon) || 'apps';
  const id = name.normalize('NFD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'app';
  const manifest = (perms: MotherPermission[]) => ({ id, name, version: '1.0.0', runtime: 'javascript' as const, icon, color, permissions: perms, entry: 'logic.js', ui: 'ui.json' });
  const keptSpec = `${SPEC_MARK} const SPEC = ${JSON.stringify({ ...spec, plan: undefined })};\n`;

  const sections = asList(spec.sections).map((s) => ({ title: asText(s.title), items: asList(s.items).map((i) => ({ ...i, ...ALIASES[asText(i.type)] }) as Raw) })).filter((s) => s.items.length > 0);
  // Righe aggiunte a un elenco mai dichiarato: l'elenco si crea dai valori, così i dati si vedono e si contano.
  for (const s of [...sections]) for (const i of [...s.items]) for (const e of [...asList(i.do), ...asList(i.buttons).flatMap((x) => asList(x.do))]) {
    const key = keyOf(e.list);
    const own = Object.entries((e.values ?? {}) as Raw);
    const items = sections.flatMap((x) => x.items);
    if (e.act !== 'add' || !key || own.length === 0 || items.some((x) => ['collection', 'input'].includes(asText(x.type)) && keyOf(x.key).toLowerCase() === key.toLowerCase())) continue;
    const nice = (k: string) => { const t = k.replace(/_+/g, ' ').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
    const kindOf = (v: unknown) => (/^\{?\s*today\(\)/.test(asText(v)) ? 'date' : /^\{?\s*time\(\)/.test(asText(v)) ? 'time' : items.some((x) => x.type === 'input' && keyOf(x.key) === keyOf(unquoted(v)) && ['number', 'slider'].includes(asText(x.kind))) ? 'number' : 'text');
    s.items.push({ type: 'collection', key, title: nice(key), add_text: '', fields: own.map(([k, v]) => ({ key: k, label: nice(k), kind: kindOf(v) })) });
  }
  const all = sections.flatMap((s) => s.items);

  const arcade = all.find((i) => i.type === 'arcade');
  if (arcade) {
    const kind = ARCADE_KINDS.find((k) => k === arcade.kind) ?? 'dodge';
    const tilt = arcade.tilt === true && ['snake', 'maze', 'dodge', 'catch', 'shoot', 'breakout'].includes(kind);
    const good = emojisOf(arcade.good);
    const bad = emojisOf(arcade.bad);
    const game = {
      kind, name, color: luminance(color) < 90 ? mix(color, '#ffffff', 0.4) : color,
      hero: emojisOf(arcade.hero)[0] || '🙂', good: good.length ? good : ['⭐'], bad: bad.length ? bad : ['dodge', 'shoot', 'runner'].includes(kind) ? ['💣'] : [],
      ...(kind === 'draw' ? { pieces: emojisOf(arcade.pieces, true).slice(0, 24), pitch: arcade.pitch === true } : {}),
      ...(tilt ? { tilt } : {}),
      lives: 3, speed: arcade.speed === 'slow' ? 0.75 : arcade.speed === 'fast' ? 1.3 : 1, levelEvery: 10,
      sky: mix(color, '#05070f', 0.85), ground: mix(color, '#0d1220', 0.65),
      t: { ...T, how: tilt ? T.howTilt : T.how[kind] },
    };
    return {
      ok: true,
      doubts,
      module: {
        manifest: manifest([]),
        ui: { type: 'screen', title: name, gap: 0, theme: { ...themeFrom(color), bg: '#05070f' }, components: [{ type: 'webGame', id: 'game', width: 360, height: 600 }] },
        code: `${keptSpec}const GAME = ${JSON.stringify(game)};\n${ARCADE_SOURCE}`,
      },
    };
  }

  // ── Nomi disponibili nelle formule ────────────────────────────────────────
  const inputs: { key: string; kind: string; value: unknown; options?: string[]; label: string }[] = [];
  const data: { key: string; value: unknown }[] = [];
  const lists: List[] = [];
  const known = () => new Set([...inputs.map((i) => i.key), ...data.map((d) => d.key), ...lists.flatMap((l) => (l.twin ? [l.key, l.twin] : [l.key]))]);

  const withoutUnit = (label: string, unit: string) => (unit ? label.split(`(${unit})`).join('').trim() || label : label);
  const readField = (f: Raw): Field => {
    const label = asText(f.label) || asText(f.key);
    const kind = asTexts(f.options).length > 1 && f.kind === 'text' ? 'choice' : asText(f.kind) || 'text';
    return { key: keyOf(f.key) || keyOf(label), label: withoutUnit(label, asText(f.unit)), kind, options: asTexts(f.options), formula: asText(f.formula) || undefined, unit: asText(f.unit) || undefined, value: f.value === null || f.value === '' ? undefined : (f.value as unknown) };
  };
  const starting = (kind: string, value: unknown, f: Raw): unknown => {
    if (kind === 'yesno') return value === true || value === 'true' || value === 'yes';
    if (kind === 'slider') return clamp(value, Number(f.min) || 0, Number(f.max) || 100, Number(f.min) || 0);
    if (kind === 'choice') { const o = asTexts(f.options); return o.find((x) => x.toLowerCase() === asText(value).toLowerCase()) ?? o[0] ?? ''; }
    return asText(value).replace(/^'([^']*)'$/, '$1');
  };

  const clocks = new Set<string>();
  // Un valore di partenza da estrarre o calcolare (numero segreto, data di oggi) si decide alla prima apertura.
  const opening: Raw[] = asList(spec.on_open);
  const atStart = (key: string, to: string) => { if (!opening.some((e) => keyOf(e.key) === key)) opening.push({ act: 'set', key, to, when: `${key} == ''` }); };
  for (const d of asList(spec.data)) {
    const key = keyOf(d.key);
    let text = asText(d.value);
    if (key && /^\{?\s*(random|pick|password|today|now|hour)\s*\(.*\)\s*\}?$/i.test(text)) { atStart(key, text); text = ''; }
    if (key && !known().has(key)) data.push({ key, value: text !== '' && Number.isFinite(Number(text)) ? Number(text) : text === 'true' ? true : text === 'false' ? false : text });
  }
  for (const i of all) {
    if (i.type === 'input') {
      const key = keyOf(i.key) || keyOf(i.label);
      // Un'ora non è una data: campo di testo, e se resta vuoto vale l'ora del momento.
      if (['date', 'text', 'time'].includes(asText(i.kind)) && CLOCK_LABEL.test(asText(i.label).trim())) { i.kind = 'text'; if (/\(/.test(asText(i.value))) i.value = ''; clocks.add(key); }
      const kind = asText(i.kind) || 'text';
      if (!key) continue;
      const twin = data.findIndex((d) => d.key === key);
      const value = i.value ?? (twin >= 0 ? data[twin].value : undefined);
      if (twin >= 0) data.splice(twin, 1);
      if (inputs.some((x) => x.key === key)) continue;
      if (kind === 'choice' && asTexts(i.options).length < 2) problem(`Input "${key}" has kind "choice" but no options: list at least two texts in "options".`);
      inputs.push({ key, kind, value: starting(kind, value, i), options: kind === 'choice' ? asTexts(i.options) : undefined, label: asText(i.label) || key });
    }
    if (i.type === 'collection') {
      const n = lists.length;
      const wanted = keyOf(i.key) || `items${n}`;
      const fields = asList(i.fields).map(readField).filter((f, at, a) => f.key && f.key !== 'done' && f.key !== 'id' && a.findIndex((x) => x.key === f.key) === at);
      if (fields.length === 0) fields.push({ key: 'name', label: 'Nome', kind: 'text', options: [] });
      for (const f of fields) {
        if (f.kind === 'choice' && f.options.length < 2) problem(`Field "${f.key}" of "${wanted}" has kind "choice" but no options: list at least two texts in "options".`);
        if (f.kind === 'formula' && !f.formula) problem(`Field "${f.key}" of "${wanted}" has kind "formula" but its "formula" is empty.`);
        if (f.kind !== 'formula' && f.formula) f.formula = undefined;
        if (['date', 'text'].includes(f.kind) && CLOCK_LABEL.test(f.label.trim())) f.kind = 'time';
      }
      const title = (fields.find((f) => f.kind === 'text') ?? fields.find((f) => f.kind === 'choice') ?? fields.find((f) => f.kind !== 'photo' && f.kind !== 'audio') ?? fields[0]).key;
      const side = fields.find((f) => f.key !== title && f.kind === 'formula') ?? fields.find((f) => f.key !== title && f.kind === 'number');
      const typed = fields.filter((f) => f.kind !== 'formula');
      const sort = asText(i.sort_by);
      // Un secondo elenco con gli stessi campi mostra gli stessi dati (es. "da fare" accanto a "tutti").
      const shape = (l: { fields: Field[] }) => l.fields.map((f) => f.key).sort().join();
      const first = lists.find((l) => l.key === wanted || (!l.twin && shape(l) === shape({ fields }) && asText(i.only_if)));
      const key = first?.key ?? wanted;
      // Lo stesso elenco scritto due volte con campi dai nomi diversi: si riconoscono dall'etichetta, gli altri si aggiungono.
      if (first) {
        const plain = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        fields.forEach((f, at) => {
          if (first.fields.some((x) => x.key === f.key)) return;
          const same = first.fields.find((x) => x.kind === f.kind && !fields.some((y) => y.key === x.key) && (plain(x.label).includes(plain(f.label)) || plain(f.label).includes(plain(x.label))));
          if (same) fields[at] = same; else first.fields.push(f);
        });
      }
      lists.push({
        key, ...(first ? { twin: wanted } : {}), p: `_l${n}_`, fields, title, value: side?.key, sort: sort || undefined, desc: i.descending === true, where: asText(i.only_if) || undefined,
        checkable: i.checkable === true || asList(i.fields).some((f) => keyOf(f.key) === 'done'), inline: typed.length <= 2 && !typed.some((f) => ['photo', 'location', 'longtext', 'audio'].includes(f.kind)),
        filter: fields.find((f) => f.kind === 'choice' && f.key !== title)?.key, filterKey: `_l${n}_filter`, searchKey: `_l${n}_search`,
        start: asList(i.start).map((r) => Object.fromEntries(Object.entries(r).flatMap(([k, v]) => { const f = fields.find((x) => x.key.toLowerCase() === keyOf(k).toLowerCase()); return f && f.kind !== 'formula' ? [[f.key, f.kind === 'number' || f.kind === 'rating' ? Number(String(v).replace(',', '.')) || 0 : f.kind === 'yesno' ? v === true || v === 'true' : asText(v)]] : []; }))).filter((r) => r[title] != null),
        buttons: [],
      });
    }
  }
  // "+1 " e "+1 ": il modello perde a volte il nome fra graffe. Con tanti nomi quante etichette, si rimette al suo posto.
  const nameInputs = inputs.filter((i) => i.kind === 'text' && i.value);
  if (nameInputs.length > 1) {
    const dangling = new Map<string, Raw[]>();
    for (const i of all) {
      const at = i.type === 'button' ? 'text' : i.type === 'stat' ? 'label' : '';
      if (at && /\s$/.test(String(i[at] ?? ''))) dangling.set(`${at}${String(i[at])}`, [...(dangling.get(`${at}${String(i[at])}`) ?? []), i]);
    }
    for (const group of dangling.values()) if (group.length === nameInputs.length) group.forEach((i, n) => { const at = i.type === 'button' ? 'text' : 'label'; i[at] = `${String(i[at])}{${nameInputs[n].key}}`; });
  }
  // Pulsanti che cambiano solo dati che nessuno legge (es. "avvia" accanto a un timer che ha già il suo): non farebbero nulla.
  const read: string[] = [];
  const gather = (node: unknown, prop = '') => {
    if (typeof node === 'string') { if (prop !== 'key') read.push(node); }
    else if (Array.isArray(node)) node.forEach((x) => gather(x, prop));
    else if (node && typeof node === 'object') Object.entries(node).forEach(([k, v]) => gather(v, k));
  };
  const toggles = (i: Raw) => i.type === 'button' && asList(i.do).length > 0 && asList(i.do).every((e) => e.act === 'set');
  const states = new Set(all.filter(toggles).flatMap((i) => asList(i.do).map((e) => keyOf(e.key))));
  // Il testo di un tasto che parla solo del proprio dato ("Avvia"/"Ferma") non conta come lettura.
  gather(all.map((i) => (toggles(i) ? { do: asList(i.do).map((e) => ({ to: states.has(asText(e.to)) || keyOf(e.key) === '' ? e.to : asText(e.to).replace(new RegExp(`\\b${keyOf(e.key)}\\b`, 'gi'), '') })) } : i)));
  const isRead = (key: string) => inputs.some((i) => i.key === key) || lists.some((l) => l.fields.some((f) => f.key === key)) || all.some((i) => i.type === 'image' && keyOf(i.key) === key) || read.some((t) => new RegExp(`\\b${key}\\b`, 'i').test(t));
  for (const section of sections) {
    const rest = section.items.filter((i) => i.type !== 'button' || !asList(i.do).length || asList(i.do).some((e) => e.act !== 'set' || isRead(keyOf(e.key))));
    if (rest.length > 0) section.items = rest;
  }
  // Un tasto della pagina che cambia un campo delle righe ("Fatto oggi") va su ogni riga, o non saprebbe quale cambiare.
  for (const section of sections) {
    section.items = section.items.filter((i) => {
      const sets = i.type === 'button' ? asList(i.do).filter((e) => e.act === 'set') : [];
      if (sets.length === 0 || asList(i.do).some((e) => e.act === 'add')) return true;
      const keys = sets.map((e) => keyOf(e.key));
      const owner = lists.find((l) => !l.twin && keys.every((k) => l.fields.some((f) => f.key === k && f.kind !== 'formula')));
      if (!owner || keys.some((k) => data.some((d) => d.key === k) || inputs.some((x) => x.key === k))) return true;
      const home = all.find((x) => x.type === 'collection' && keyOf(x.key) === owner.key);
      if (!home || asList(home.buttons).length >= 3) return true;
      const { type: _type, when: _when, ...button } = i;
      for (const s of sections) s.items = s.items.map((x) => (x === home ? Object.assign(home, { buttons: [...asList(home.buttons), button] }) : x));
      return false;
    });
  }
  // Estrarre a ogni lettura del sensore farebbe lampeggiare le risposte: vale la soglia usata lì accanto.
  for (const i of sections.flatMap((s) => s.items)) {
    const list = i.type === 'every' ? asList(i.do) : [];
    const read = list.find((e) => e.act === 'sensor');
    const limit = read && list.find((e) => asText(e.when).includes(keyOf(read.key)));
    if (limit) for (const e of list) if (e.act === 'set' && !asText(e.when) && /\b(pick|random)\s*\(/.test(asText(e.to))) e.when = limit.when;
  }
  const loops = JSON.stringify(sections).includes('"loop":true');
  for (const i of sections.flatMap((s) => s.items)) {
    if (i.type !== 'button') continue;
    const list = asList(i.do);
    // Un suono continuo deve potersi fermare.
    if (loops && /\b(stop|ferma\w*|spegni\w*|silenzio|basta|parar?|arr[eê]t\w*|stopp\w*)\b/i.test(asText(i.text)) && !list.some((e) => e.act === 'stop_sound' || e.act === 'sound')) i.do = [{ act: 'stop_sound' }, ...list];
    // "ultimo = adesso" prima di misurare quanto è passato da "ultimo" darebbe sempre zero.
    const at = list.findIndex((e) => e.act === 'set' && /^\{?\s*now\(\)\s*\}?$/.test(asText(e.to)));
    const later = at >= 0 ? list.findIndex((e, n) => n > at && asText(e.to).includes('now()') && new RegExp(`\\b${keyOf(list[at].key)}\\b`).test(asText(e.to))) : -1;
    if (later > at && at >= 0) { const next = [...list]; next.push(...next.splice(at, 1)); i.do = next; }
    // Il numero segreto cambia solo quando è stato indovinato, e ce n'è uno fin dall'inizio.
    for (const e of asList(i.do)) {
      const secret = keyOf(e.key);
      if (e.act !== 'set' || !/\brandom\s*\(/.test(asText(e.to)) || !data.some((d) => d.key === secret)) continue;
      const guess = inputs.find((x) => asList(i.do).some((o) => o !== e && new RegExp(`\\b${x.key}\\s*==?\\s*${secret}\\b|\\b${secret}\\s*==?\\s*${x.key}\\b`).test(`${asText(o.to)} ${asText(o.when)}`)));
      if (!guess) continue;
      if (data.some((d) => d.key === secret && d.value === '')) atStart(secret, asText(e.to));
      if (!asText(e.when)) {
        e.when = `${guess.key} == ${secret}`;
        // Il campo si svuota dopo, altrimenti il confronto non avrebbe più senso.
        const clear = asList(i.do).filter((o) => o.act === 'set' && keyOf(o.key) === guess.key);
        i.do = [...asList(i.do).filter((o) => !clear.includes(o)), ...clear];
      }
    }
  }
  // Un pulsante può scrivere un dato mai dichiarato: l'intenzione è chiara.
  const effectsIn = (v: unknown): Raw[] => asList(v);
  const everyEffect: Raw[] = [];
  const collect = (node: unknown) => {
    if (Array.isArray(node)) node.forEach(collect);
    else if (node && typeof node === 'object') { const o = node as Raw; if (o.act) everyEffect.push(o); Object.values(o).forEach(collect); }
  };
  collect(sections.map((s) => s.items)); collect(opening);
  for (const e of everyEffect) {
    const key = keyOf(e.key);
    const isField = lists.some((l) => l.fields.some((f) => f.key === key));
    if (key && ['set', 'photo', 'scan', 'locate', 'sensor', 'record'].includes(asText(e.act)) && !known().has(key) && !isField) data.push({ key, value: e.act === 'sensor' ? 0 : '' });
  }

  // Un risultato che un pulsante "Calcola" copia dai campi resterebbe vecchio: diventa una formula sempre aggiornata.
  const derived: { key: string; value: string }[] = [];
  for (const d of [...data]) {
    const sets = everyEffect.filter((e) => e.act === 'set' && keyOf(e.key) === d.key);
    // Un valore di partenza che è una formula ("sum(spese.euro)") e che nessuno cambia: va calcolato, non mostrato come testo.
    const own = unquoted(d.value);
    if (sets.length === 0 && typeof d.value === 'string' && /[(*\/]/.test(own)) {
      try {
        const { names: used } = parse(own);
        if (used.length > 0 && used.every((n) => [...known()].some((k) => k.toLowerCase() === n.split('.')[0].toLowerCase()))) { derived.push({ key: d.key, value: own }); continue; }
      } catch { /* era davvero un testo */ }
    }
    const live = sets.map((e) => unquoted(e.to)).filter((t) => t && !/^('[^']*'|"[^"]*"|[-\d.,]+|true|false)$/.test(t));
    if (new Set(live).size !== 1 || sets.some((e) => asText(e.when) && unquoted(e.to) === live[0]) || everyEffect.some((e) => e.act !== 'set' && keyOf(e.key) === d.key)) continue;
    try {
      const { names: used } = parse(live[0]);
      const inputOnly = used.length > 0 && used.every((n) => inputs.some((i) => i.key === n) || derived.some((x) => x.key === n));
      if (inputOnly && /[*\/^(]/.test(live[0]) && !/\b(random|pick|password|now|time|today|days|hour)\s*\(/i.test(live[0])) derived.push({ key: d.key, value: live[0] });
    } catch { /* la formula sbagliata viene segnalata più avanti */ }
  }

  // ── Formule e testi ───────────────────────────────────────────────────────
  const names = known();
  const hasTimer = all.some((i) => i.type === 'timer');
  if (hasTimer) ['phase', 'current_phase', 'currentPhase', 'round', 'seconds', 'remaining', 'running'].forEach((n) => { if (!names.has(n)) names.add(n); });
  const rowNames = new Set(lists.flatMap((l) => l.fields.map((f) => f.key)));
  const optionsOf = (key: string): string[] | undefined => {
    const bare = key.split('.').pop() as string;
    return inputs.find((i) => i.key === key)?.options ?? (inputs.some((i) => i.key === key) || data.some((d) => d.key === key) ? undefined : lists.flatMap((l) => l.fields).find((f) => f.key === bare && f.kind === 'choice')?.options);
  };
  const formula = (source: unknown, where: string, row?: List): string => {
    // "scelta.nome": un dato è un valore solo, non una riga.
    const text = asText(source).replace(/^=\s*/, '').replace(/^\{+([^{}]*)\}+$/, '$1').replace(/\b(\w+\.\w+)\[([^\][]+)\]/g, 'nth($1, ($2) + 1)').replace(/\b(\w+)\.([a-z]\w*)\b/g, (whole, head: string) => (data.some((d) => d.key === head) || inputs.some((i) => i.key === head) ? head : whole));
    if (!text) return '0';
    try {
      const { names: used, pairs } = parse(text);
      for (const n of used) {
        const [head, field] = n.split('.');
        const list = lists.find((l) => l.key.toLowerCase() === head.toLowerCase() || l.twin?.toLowerCase() === head.toLowerCase());
        const has = (set: Iterable<string>, x: string) => [...set].some((k) => k.toLowerCase() === x.toLowerCase());
        if (field && list) {
          if (!has([...list.fields.map((f) => f.key), 'done', 'checked', 'id', 'length', 'count'], field)) problem(`${where}: "${n}" does not exist. Fields of ${list.key}: ${list.fields.map((f) => f.key).join(', ')}.`);
          continue;
        }
        const usable = has(names, n) || (row ? has([...row.fields.map((f) => f.key), 'done', 'checked'], n) : used.some((u) => lists.some((l) => l.key.toLowerCase() === u.split('.')[0].toLowerCase())) && has([...rowNames, 'done', 'checked'], n));
        if (!usable) problem(`${where}: the formula "${text}" uses "${n}", which does not exist. Available: ${[...names, ...(row ? row.fields.map((f) => f.key) : [])].join(', ') || 'nothing'}. Texts need quotes, like 'red'.`);
      }
      for (const [key, value] of pairs) {
        const options = optionsOf(key);
        if (options && value && !options.some((o) => o.toLowerCase() === value.trim().toLowerCase())) problem(`${where}: "${key}" is compared with '${value}', but its options are: ${options.join(', ')}.`);
      }
    } catch (e) {
      problem(`${where}: the formula "${text}" is not valid (${(e as Error).message}). Use only names, numbers, 'texts', + - * / % ^, comparisons, and, or, and the listed functions.`);
      return '0';
    }
    return text;
  };
  /** Nei valori da assegnare una parola sola che non è un nome conosciuto è un testo senza apici. */
  const valueFor = (v: unknown, row?: List): string => {
    const t = unquoted(v);
    if (t === '') return "''";
    if (clocks.has(t)) return `if(${t} == '', time(), ${t})`;
    const word = /^[^'"()+*/<>=,{}]+$/.test(t) && !/^[\d.\s-]+$/.test(t) && !/^(not|true|false)\b/i.test(t);
    const isName = [...names, ...rowNames, ...(row?.fields.map((f) => f.key) ?? [])].some((k) => t.toLowerCase().split(/[^\w.]+/).some((w) => w.split('.')[0] === k.toLowerCase()));
    return word && !isName ? `'${t}'` : t;
  };
  const template = (source: unknown, where: string, row?: List): Part[] => {
    // "'Ciao ' + nome" scritto come formula, ma senza graffe.
    const whole = asText(source).replace(/[{}]/g, '');
    if (/^'[^]*'\s*\+|\+\s*'[^]*'$/.test(whole)) {
      try { parse(whole); return [{ e: formula(whole, where, row) }]; } catch { /* era davvero un testo */ }
    }
    // "pick(frasi.testo)" da solo è una formula rimasta senza graffe.
    if (/^(pick|list|last|first|sum|count|avg|round|if)\([^]*\)$/.test(asText(source).trim())) {
      try { parse(whole); return [{ e: formula(whole, where, row) }]; } catch { /* era davvero un testo */ }
    }
    // Una graffa aperta e mai chiusa: se manca solo la chiusura si aggiunge, altrimenti l'utente vedrebbe la formula.
    const tail = /\{([^{}]*)$/.exec(asText(source));
    if (tail) {
      const inner = tail[1].replace(/['\s]+$/, (q) => (q.includes("'") && (tail[1].split("'").length - 1) % 2 ? q.replace(/'/, '') : q));
      let ok = false;
      for (const guess of [tail[1], `${tail[1]})`, `${tail[1]}))`, inner]) { try { parse(guess); ok = true; return template(`${asText(source).slice(0, tail.index)}{${guess}}`, where, row); } catch { if (ok) throw new Error('formula'); } }
      problem(`${where}: the text "${asText(source).slice(0, 80)}…" has a "{" that is never closed, or it was cut because it is too long. Split long texts into several short ones.`);
    }
    return asText(source).split(/(\{\{?[^{}]+\}\}?)/).filter(Boolean).map((p) => (/^\{\{?[^{}]+\}\}?$/.test(p) ? { e: formula(p.replace(/^\{+|\}+$/g, ''), where, row) } : p));
  };

  const show: Raw[] = [];
  const charts: Raw[] = [];
  const buttons: Raw[][] = [];
  const every: Raw[] = [];
  const engines: Raw[] = [];
  const best: string[] = [];
  const out = (entry: Raw): string => { const key = `_v${show.length}`; show.push({ key, ...entry }); return key; };

  const effects = (v: unknown, where: string, row?: List): Raw[] => effectsIn(v).flatMap((e): Raw[] => {
    const act = asText(e.act);
    const t = (k: string) => template(e[k], where, row);
    const when = asText(e.when) ? { when: formula(e.when, where, row) } : {};
    const key = keyOf(e.key);
    const target = [...names, ...(row?.fields.map((f) => f.key) ?? [])].find((k) => k.toLowerCase() === key.toLowerCase()) ?? key;
    const needKey = () => { if (!key) problem(`${where}: the "${act}" effect needs a "key" telling where to store the result.`); };
    const list = lists.find((l) => l.key.toLowerCase() === keyOf(e.list).toLowerCase());
    switch (act) {
      case 'set': needKey(); return [{ act, key: target, to: formula(valueFor(e.to, row), where, row), ...when }];
      case 'add': {
        if (!list) { problem(`${where}: "add" needs "list", the key of a collection (${lists.map((l) => l.key).join(', ') || 'there is none'}).`); return []; }
        const values = Object.entries((e.values ?? {}) as Raw).flatMap(([k, v]) => { const f = list.fields.find((x) => x.key.toLowerCase() === keyOf(k).toLowerCase()); return f && f.kind !== 'formula' ? [[f.key, formula(valueFor(v, row), where, row)]] : []; });
        // La posizione del momento si legge prima di aggiungere la riga.
        const places = list.fields.filter((f) => f.kind === 'location' && Object.entries((e.values ?? {}) as Raw).some(([k, v]) => k.toLowerCase() === f.key.toLowerCase() && /^['"{]*(locate|gps|position|location|here|current\w*)(\(\))?['"}]*$/i.test(asText(v)) && !known().has(asText(v))));
        if (places.length > 0) {
          permissions.add('location');
          if (!data.some((d) => d.key === 'herePlace')) data.push({ key: 'herePlace', value: '' });
          names.add('herePlace');
          for (let at = problems.length - 1; at >= 0; at--) if (problems[at].startsWith(where) && places.length > 0 && /which does not exist/.test(problems[at])) problems.splice(at, 1);
          return [{ act: 'locate', key: 'herePlace', ...when }, { act, list: list.key, values: Object.fromEntries([...values.filter(([k]) => !places.some((f) => f.key === k)), ...places.map((f) => [f.key, 'herePlace'])]), ...when }];
        }
        if (values.length === 0) problem(`${where}: "add" needs "values" for the fields of ${list.key}: ${list.fields.map((f) => f.key).join(', ')}.`);
        return [{ act, list: list.key, values: Object.fromEntries(values), ...when }];
      }
      case 'clear': if (!list) { problem(`${where}: "clear" needs "list", the key of a collection.`); return []; } return [{ act, list: list.key, ...when }];
      case 'sound': {
        const sound = asText(e.sound) || 'beep';
        const fixed = !sound.includes('{');
        const verse = VERSES.find(([names]) => names.test(sound));
        if (verse) return [{ act: 'say', text: [verse[opts.language === 'it' ? 1 : 2]], ...when }];
        const valid = /^tick\b/i.test(sound) || SOUND_NAMES.includes(sound.toLowerCase()) || sound.split(/[\s,]+/).some((n) => noteFrequency(n.split(':')[0]) !== undefined);
        if (fixed && !valid) problem(`${where}: the sound "${sound}" does not exist. Use one of ${SOUND_NAMES.join(', ')}, or notes like "C4 E4 G4".`);
        return [{ act, sound: template(sound, where, row), loop: e.loop === true && (LOOPING_SOUNDS.includes(sound.toLowerCase()) || / /.test(sound) || !fixed), ...when }];
      }
      case 'stop_sound': case 'vibrate': return [{ act, ...when }];
      case 'say': case 'share': case 'copy': return [{ act, text: t('text'), ...when }];
      case 'notify': permissions.add('notifications'); return [{ act, title: t('title'), text: t('text'), after: formula((/\b24\s*\*\s*60\s*\)*\s*$/.test(asText(e.after)) && !/60\s*\*\s*24|3600/.test(asText(e.after)) ? `(${asText(e.after)}) * 60` : asText(e.after)) || '1', where, row), ...(asText(e.times) ? { times: formula(asText(e.times), where, row) } : {}), ...when }];
      case 'open': permissions.add('linking'); return [{ act, url: t('url'), ...when }];
      case 'map': permissions.add('linking'); return [{ act, place: formula(asText(e.place), where, row), ...when }];
      case 'call': permissions.add('linking'); return [{ act, number: t('number'), ...when }];
      case 'sms': permissions.add('linking'); return [{ act, number: t('number'), text: t('text'), ...when }];
      case 'email': permissions.add('linking'); return [{ act, to: t('to'), subject: t('subject'), text: t('text'), ...when }];
      case 'torch': permissions.add('torch'); return [{ act, on: formula(asText(e.on) || 'true', where, row), ...when }];
      case 'photo': needKey(); permissions.add('camera'); return [{ act, key: target, ...when }];
      case 'scan': needKey(); permissions.add('qrScanner'); return [{ act, key: target, ...when }];
      case 'locate': needKey(); permissions.add('location'); return [{ act, key: target, ...when }];
      case 'sensor': needKey(); permissions.add(e.sensor === 'noise' ? 'audioRecorder' : 'sensors'); return [{ act, key: target, sensor: ['motion', 'rotation', 'compass', 'pressure', 'light', 'tilt', 'shake', 'steps', 'noise'].includes(asText(e.sensor)) ? asText(e.sensor) : 'motion', ...when }];
      case 'record': needKey(); permissions.add('audioRecorder'); return [{ act, key: target, on: formula(asText(e.on) || 'true', where, row), ...when }];
      case 'play': needKey(); permissions.add('audioRecorder'); return [{ act, key: target, ...when }];
      case 'goto': { const tab = sections.findIndex((s) => s.title.toLowerCase() === asText(e.section).toLowerCase()); return tab >= 0 ? [{ act, tab, ...when }] : []; }
      default: problem(`${where}: unknown effect "${act}".`); return [];
    }
  });

  // ── Interfaccia ───────────────────────────────────────────────────────────
  let serial = 0;
  const uid = (p: string) => `${p}${serial++}`;
  const text = (t: string, variant?: 'display' | 'title' | 'subtitle' | 'body' | 'caption', extra: Raw = {}): UiNode => ({ type: 'text', text: t, variant, ...extra }) as UiNode;
  const row = (components: UiNode[], extra: Raw = {}): UiNode => ({ type: 'box', direction: 'row', gap: 10, components, ...extra }) as UiNode;
  const tap = (label: string, action: string, extra: Raw = {}): UiNode => ({ type: 'button', id: uid('b'), text: label, action, ...extra }) as UiNode;
  const grow = { layout: { flex: 1 } };

  const control = (key: string, f: { kind: string; label: string; options?: string[]; unit?: string }, raw: Raw, action?: string): UiNode[] => {
    const label = f.unit && f.kind !== 'slider' ? `${f.label} (${f.unit})` : f.label;
    const onChange = action ? { action } : {};
    if (f.kind === 'yesno') return [{ type: 'switch', id: uid('i'), bind: key, label, ...onChange }];
    if (f.kind === 'choice') return [{ type: 'select', id: uid('i'), bind: key, label, options: (f.options ?? []).map((o) => ({ label: o, value: o })), ...onChange }];
    if (f.kind === 'rating') return [{ type: 'slider', id: uid('i'), bind: key, label, min: 1, max: 5, step: 1, unit: '★', ...onChange }];
    if (f.kind === 'slider') {
      const min = Number(raw.min) || 0;
      const max = Number(raw.max) > min ? Number(raw.max) : min + 100;
      return [{ type: 'slider', id: uid('i'), bind: key, label, min, max, step: Number(raw.step) > 0 ? Number(raw.step) : 1, ...(f.unit ? { unit: f.unit } : {}), ...onChange }];
    }
    const placeholder = f.kind === 'date' ? T.date : label;
    return [text(label, 'caption'), (f.kind === 'longtext'
      ? { type: 'textarea', id: uid('i'), bind: key, placeholder, ...onChange }
      : { type: 'input', id: uid('i'), bind: key, placeholder, keyboardType: f.kind === 'number' ? 'decimal-pad' : 'default', ...onChange }) as UiNode];
  };

  const buttonGrid = (made: { node: UiNode; label: string }[]): UiNode[] => {
    if (made.length === 1) return [made[0].node];
    const longest = Math.max(...made.map((m) => m.label.replace(/\{+[^{}]*\}+/g, 'xxxxxx').length));
    const columns = made.length === 2 && longest <= 16 ? 2 : longest <= 3 ? Math.min(4, made.length) : longest <= 9 ? Math.min(3, made.length) : longest <= 18 ? 2 : 1;
    const rows: UiNode[] = [];
    for (let i = 0; i < made.length; i += columns) {
      const cells: UiNode[] = made.slice(i, i + columns).map((m) => ({ ...m.node, layout: { flex: 1 } }) as UiNode);
      // L'ultima riga incompleta mantiene la larghezza delle altre.
      while (cells.length < columns && made.length > columns) cells.push({ type: 'box', direction: 'row', components: [], layout: { flex: 1 } });
      rows.push(columns === 1 ? cells[0] && made[i].node : row(cells));
    }
    return rows;
  };

  const collectionUi = (raw: Raw, n: number): UiNode[] => {
    const c = lists[n];
    const p = c.p;
    const where = `Collection "${c.key}"`;
    for (const f of c.fields) if (f.formula) f.formula = formula(f.formula, `${where}, field "${f.key}"`, c);
    if (c.sort) c.sort = formula(c.sort, `${where}, sort_by`, c);
    if (c.where) c.where = formula(c.where, `${where}, only_if`, c);
    const title = asText(raw.title);
    const form = c.fields.filter((f) => f.kind !== 'formula').flatMap((f): UiNode[] => {
      const key = `${p}f_${f.key}`;
      if (f.kind === 'audio') {
        permissions.add('audioRecorder');
        const rec = `${c.p}rec`;
        return [tap(`🎙️ ${f.label}`, `rec${n}`, { variant: 'secondary', actionInput: { field: f.key, on: true }, visibleWhen: `!${rec}` }), tap(`⏹️ ${f.label}`, `rec${n}`, { variant: 'danger', actionInput: { field: f.key, on: false }, visibleWhen: rec }), text('✅ 🎙️', 'caption', { visibleWhen: key })];
      }
      if (f.kind === 'photo') { permissions.add('camera'); return [{ type: 'image', bind: key, height: 180, visibleWhen: key }, tap(T.takePhoto, `photo${n}`, { icon: 'camera', variant: 'secondary', actionInput: { field: f.key } })]; }
      if (f.kind === 'location') { permissions.add('location'); return [text(f.label, 'caption'), text(`{{${key}}}`, 'body', { visibleWhen: key }), tap(T.here, `locate${n}`, { icon: 'location', variant: 'secondary', actionInput: { field: f.key } })]; }
      return control(key, f, {});
    });
    const rowButtons = asList(raw.buttons).map((b) => {
      c.buttons.push(effects(b.do, `${where}, button "${asText(b.text)}"`, c));
      return { label: asText(b.text), node: tap(asText(b.text) || 'OK', `row${n}`, { ...(asText(b.icon) ? { icon: asText(b.icon) } : {}), variant: 'secondary', actionInput: { n: c.buttons.length - 1 } }) };
    });
    const details = c.fields.flatMap((f): UiNode[] => {
      const key = `${p}d_${f.key}`;
      if (f.kind === 'audio') { permissions.add('audioRecorder'); return [tap(`▶️ ${f.label}`, `audio${n}`, { variant: 'secondary', actionInput: { field: f.key }, visibleWhen: `${key}` })]; }
      if (f.kind === 'photo') return [{ type: 'image', bind: key, height: 220, visibleWhen: key }];
      if (f.key === c.title) return [text(`{{${key}}}`, 'title')];
      return [{ type: 'box', direction: 'column', gap: 2, visibleWhen: key, components: [text(f.label, 'caption'), text(`{{${key}}}`),
        ...(f.kind === 'location' ? [tap(T.map, `map${n}`, { icon: 'map', variant: 'secondary', actionInput: { field: f.key } })] : [])] } as UiNode];
    });
    if (c.fields.some((f) => f.kind === 'location')) permissions.add('linking');
    const filter = c.fields.find((f) => f.key === c.filter);
    return [
      ...(title && title.toLowerCase() !== sections.find((s) => s.items.includes(raw))?.title.toLowerCase() ? [text(title, 'subtitle')] : []),
      ...(c.inline ? [] : [tap(asText(raw.add_text) || T.add, `new${n}`, { icon: 'add', ...(sections.some((x) => x.items.includes(raw) && x.items.some((o) => o.type === 'button')) ? { variant: 'secondary' } : {}), visibleWhen: `${p}isList` })]),
      { type: 'card', visibleWhen: `${p}isForm`, components: [...form, text(`{{${p}msg}}`, 'caption', { visibleWhen: `${p}msg` }),
        row([tap(T.save, `save${n}`, { icon: 'checkmark', ...grow }), tap(T.cancel, `close${n}`, { variant: 'ghost', visibleWhen: `${p}canClose`, ...grow })])] },
      { type: 'box', direction: 'column', gap: 10, visibleWhen: `${p}isList`, components: [
        ...(filter ? [{ type: 'select', id: uid('i'), bind: c.filterKey, options: [{ label: T.all, value: '' }, ...filter.options.map((o) => ({ label: o, value: o }))], action: 'change' } as UiNode] : []),
        ...(c.inline ? [] : [{ type: 'input', id: uid('i'), bind: c.searchKey, placeholder: T.search, action: 'change' } as UiNode]),
        { type: 'list', id: uid('l'), bind: `${p}rows`, titleKey: 'title', subtitleKey: 'sub', valueKey: 'value', emptyText: asText(raw.empty_text) || T.empty,
          ...(c.checkable ? { doneKey: 'done', toggleAction: `toggle${n}` } : {}), itemAction: `open${n}`, ...(c.inline ? { deleteAction: `remove${n}` } : {}) },
      ] },
      { type: 'card', visibleWhen: `${p}isView`, components: [...details, ...buttonGrid(rowButtons),
        ...(c.checkable ? [tap(T.done, `toggle${n}`, { icon: 'checkmark-circle', variant: 'secondary' })] : []),
        text(`{{${p}msg}}`, 'caption', { visibleWhen: `${p}msg` }),
        row([tap(T.back, `close${n}`, { variant: 'ghost', icon: 'arrow-back', ...grow }), tap(T.edit, `edit${n}`, { variant: 'secondary', ...grow }), tap(T.remove, `remove${n}`, { variant: 'danger', ...grow })])] },
    ];
  };

  const engineUi = (i: Raw): UiNode[] => {
    const n = engines.length;
    const p = `_g${n}_`;
    const engine = (extra: Raw) => { engines.push({ type: i.type === 'flashcards' ? 'quiz' : i.type, p, ...extra }); };
    const cell = (index: number | string, key: string, extra: Raw = {}): UiNode => tap(`{{${p}${key}}}`, `pick${n}`, { variant: 'secondary', actionInput: { i: index }, ...grow, ...extra });
    const grid = (total: number, columns: number, make: (at: number) => UiNode, gap = 8): UiNode[] =>
      Array.from({ length: Math.ceil(total / columns) }, (_, r) => row(Array.from({ length: columns }, (__, c) => (r * columns + c < total ? make(r * columns + c) : ({ type: 'box', direction: 'row', components: [], layout: { flex: 1 } } as UiNode))), { gap }));
    const again = tap(T.newGame, `begin${n}`, { icon: 'refresh' });
    const label = asText(i.title) ? [text(asText(i.title), 'subtitle')] : [];
    switch (i.type) {
      case 'timer': {
        const presets = asList(i.presets).map((x) => ({ label: asText(x.label), seconds: clamp(x.seconds, 1, 360000, 0) })).filter((x) => x.label && x.seconds);
        const phases = asList(i.phases).map((x) => ({ name: asText(x.name), seconds: formula(x.seconds, 'Timer phase') }));
        if (!presets.length && !phases.length) problem('The timer needs "phases" (each with name and seconds) or "presets" (each with label and seconds).');
        engine({ presets, phases, rounds: formula(asText(i.rounds) || '1', 'Timer rounds'), sound: 'beep', do: effects(i.do, 'Timer end') });
        return [...label, { type: 'card', components: [
          ...(presets.length ? [{ type: 'select', id: uid('i'), bind: `${p}preset`, options: presets.map((x, at) => ({ label: x.label, value: String(at) })), action: `reset${n}` } as UiNode] : []),
          text(`{{${p}name}}`, 'subtitle', { layout: { textAlign: 'center' } }),
          { type: 'progress', id: uid('p'), variant: 'ring', bind: `${p}done`, max: 100, label: `{{${p}text}}`, size: 210, ...(phases.some((x) => /inspir|inhal|breath?e? ?in|inala|einatm/i.test(x.name)) ? { swellBind: `${p}swell` } : {}) },
          text(`{{${p}info}}`, 'caption', { layout: { textAlign: 'center' } }),
          row([tap(`{{${p}button}}`, `go${n}`, { icon: 'timer', ...grow }), tap(T.reset, `reset${n}`, { variant: 'secondary', icon: 'refresh', ...grow })]),
        ] }, { type: 'timer', id: uid('t'), tickAction: `tick${n}`, intervalMs: 250, activeBind: `${p}on` }];
      }
      case 'stopwatch':
        engine({});
        return [...label, { type: 'card', components: [text(`{{${p}text}}`, 'display', { layout: { textAlign: 'center' } }),
          row([tap(`{{${p}button}}`, `go${n}`, { icon: 'timer', ...grow }), tap(T.lap, `lap${n}`, { variant: 'secondary', icon: 'flag', ...grow }), tap(T.reset, `reset${n}`, { variant: 'ghost', ...grow })]),
          { type: 'list', bind: `${p}laps`, titleKey: 'title', subtitleKey: 'sub', valueKey: 'value', emptyText: ' ' }] },
          { type: 'timer', id: uid('t'), tickAction: `tick${n}`, intervalMs: 100, activeBind: `${p}on` }];
      case 'quiz': case 'flashcards': {
        const askedList = asList(i.questions).map((q) => asText(q.q).split('.')[0].toLowerCase());
        const pairs = lists.filter((l) => l.fields.filter((f) => f.kind === 'text' || f.kind === 'longtext').length >= 2);
        // Domande assenti o che nominano i campi di una raccolta: vuole interrogare sui dati dell'utente.
        const from = lists.find((l) => l.key.toLowerCase() === keyOf(i.from).toLowerCase()) ?? pairs.find((l) => askedList.includes(l.key.toLowerCase())) ?? (askedList.length < 5 ? pairs[0] : undefined);
        const seen = new Set<string>();
        const questions = asList(i.questions).map((q) => ({ q: asText(q.q), a: asText(q.a), wrong: asTexts(q.wrong).slice(0, 3) })).filter((q) => q.q && q.a && !seen.has(q.q) && seen.add(q.q));
        const usual = from?.fields.filter((f) => f.kind === 'text' || f.kind === 'longtext') ?? [];
        const fieldOf = (v: unknown, or?: Field) => from?.fields.find((f) => f.key.toLowerCase() === keyOf(v).toLowerCase())?.key ?? or?.key;
        const [ask, answer] = [fieldOf(i.ask, usual[0]), fieldOf(i.answer, usual[1])];
        if (from && (!ask || !answer || ask === answer)) problem(`The quiz reads "${from.key}": set "ask" and "answer" to two different fields of it.`);
        if (!from && questions.length < 2) problem('The quiz needs at least 12 "questions", each with q, a and three wrong answers. For questions on what the user saves, use a flashcards item.');
        else if (!from && questions.length < 8) doubts.push(`The quiz has only ${questions.length} questions: write at least 12.`);
        engine({ from: from?.key, ask, answer, questions: from ? [] : questions, count: clamp(i.count, 3, 50, 10) });
        best.push(`${p}best`);
        return [...label, { type: 'card', components: [
          { type: 'box', direction: 'column', gap: 12, visibleWhen: `${p}intro`, components: [text(name, 'title', { layout: { textAlign: 'center' } }), text(`{{${p}bestText}}`, 'caption', { layout: { textAlign: 'center' } }), tap(T.start, `begin${n}`, { icon: 'play' })] },
          { type: 'box', direction: 'column', gap: 12, visibleWhen: `${p}play`, components: [row([text(`{{${p}step}}`, 'caption', grow), text(`{{${p}points}}`, 'caption')]), text(`{{${p}q}}`, 'title'),
            ...[0, 1, 2, 3].map((o) => tap(`{{${p}o${o}}}`, `pick${n}`, { variant: 'secondary', actionInput: { i: o }, visibleWhen: `${p}has${o}` })),
            text(`{{${p}say}}`, 'subtitle', { layout: { textAlign: 'center' } }), tap(T.nextQuestion, `next${n}`, { icon: 'arrow-forward', visibleWhen: `${p}answered` })] },
          { type: 'box', direction: 'column', gap: 12, visibleWhen: `${p}end`, components: [text(T.result, 'subtitle', { layout: { textAlign: 'center' } }), text(`{{${p}result}}`, 'display', { layout: { textAlign: 'center' } }), text(`{{${p}bestText}}`, 'caption', { layout: { textAlign: 'center' } }), tap(T.again, `begin${n}`, { icon: 'refresh' })] },
        ] }];
      }
      case 'hangman': {
        const words = asList(i.words).map((w) => ({ word: asText(w.word), hint: asText(w.hint) })).filter((w) => /^[A-Za-z\u00c0-\u00ff' -]{3,24}$/.test(w.word));
        if (words.length >= 3 && words.length < 10) doubts.push(`The hangman has only ${words.length} words: write at least 15.`);
        if (words.length < 3) problem('The hangman needs at least 15 "words", each with word and hint.');
        engine({ words });
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
        return [...label, { type: 'card', components: [text(`{{${p}lives}}`, 'body', { layout: { textAlign: 'center' } }), text(`{{${p}shown}}`, 'title', { layout: { textAlign: 'center' } }), text(`{{${p}say}}`, 'subtitle', { layout: { textAlign: 'center' } }), again] },
          ...grid(26, 6, (at) => cell(letters[at], `k${letters[at]}`, { style: { padding: 6 } }), 6)];
      }
      case 'board': {
        const four = i.game === 'connect4';
        if (i.game === 'memory') {
          const cards = emojisOf(i.cards).slice(0, 8);
          // "cards": "nipoti" oppure "nipoti.foto": si gioca con le foto dell'elenco.
          const own = lists.filter((l) => !l.twin && l.fields.some((f) => f.kind === 'photo'));
          const album = own.find((l) => keyOf(asText(i.cards).split('.')[0]) === l.key) ?? (cards.length === 0 ? own[0] : undefined);
          const photo = album ? { list: album.key, field: album.fields.find((f) => f.kind === 'photo')!.key } : undefined;
          const spare = ['🍎', '🚗', '🐶', '🌟', '⚽', '🎵', '🌈', '🍕'].filter((x) => !cards.includes(x));
          while (cards.length < 6 || cards.length % 2) cards.push(spare.shift() as string);
          if (photo) cards.length = 6;
          engine({ type: 'memory', cards, ...(photo ? { photo } : {}) });
          best.push(`${p}best`);
          return [...label, text(`{{${p}say}}`, 'title', { layout: { textAlign: 'center' } }), text(`{{${p}score}}`, 'caption', { layout: { textAlign: 'center' } }), ...grid(cards.length * 2, photo ? 3 : 4, (at) => {
            const face = cell(at, `c${at}`, { style: { fontSize: 28 } });
            return photo ? ({ type: 'box', direction: 'column', layout: { flex: 1 }, components: [{ type: 'image', bind: `${p}v${at}`, height: 100, visibleWhen: `${p}v${at}` }, { ...face, layout: {}, visibleWhen: `!${p}v${at}` }] } as UiNode) : face;
          }), again];
        }
        const marks = asTexts(i.marks);
        engine({ type: 'board', rows: four ? 6 : 3, cols: four ? 7 : 3, need: four ? 4 : 3, drop: four, computer: i.computer === true, marks: marks.length === 2 ? marks : four ? ['🔴', '🟡'] : ['❌', '⭕'] });
        best.push(`${p}w0`, `${p}w1`);
        return [...label, text(`{{${p}say}}`, 'title', { layout: { textAlign: 'center' } }), text(`{{${p}score}}`, 'caption', { layout: { textAlign: 'center' } }),
          ...grid(four ? 42 : 9, four ? 7 : 3, (at) => cell(at, `c${at}`, { style: four ? { fontSize: 20, padding: 4 } : { fontSize: 38 } }), four ? 4 : 8), again];
      }
      default: { // keypad
        engine({ type: 'keypad' });
        const keys = ['C', '( )', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', T.comma, '⌫', '='];
        return [...label, { type: 'card', components: [text(`{{${p}before}}`, 'caption', { layout: { textAlign: 'right' } }), text(`{{${p}text}}`, 'display', { layout: { textAlign: 'right' } })] },
          ...grid(20, 4, (at) => tap(keys[at], `pick${n}`, { variant: keys[at] === '=' ? 'primary' : keys[at] === 'C' ? 'danger' : 'secondary', actionInput: { i: keys[at] }, style: { fontSize: 22 }, ...grow }))];
      }
    }
  };

  let listAt = 0;
  const itemUi = (i: Raw): UiNode[] => {
    // Un campo che dipende da se stesso sparirebbe mentre lo si compila.
    const own = i.type === 'input' && new RegExp(`\\b${keyOf(i.key)}\\b`).test(asText(i.when));
    const when = asText(i.when) && !own ? { visibleWhen: out({ when: formula(i.when, `"when" of ${asText(i.type)}`) }) } : {};
    switch (i.type) {
      case 'text': {
        const size = asText(i.size);
        const variant = size === 'huge' ? 'display' : size === 'big' ? 'title' : size === 'small' ? 'caption' : 'body';
        const extra = { ...when, ...(size === 'huge' || size === 'big' ? { layout: { textAlign: 'center' } } : {}), ...(size === 'huge' ? { style: { fontSize: 56 } } : {}) };
        const parts = template(i.text, `Text "${asText(i.text).slice(0, 30)}"`);
        return parts.some((x) => typeof x !== 'string') ? [text(`{{${out({ parts })}}}`, variant, extra)] : parts.length ? [text(parts.join(''), variant, extra)] : [];
      }
      case 'input': {
        const key = keyOf(i.key) || keyOf(i.label);
        const nodes = control(key, { kind: asText(i.kind) || 'text', label: withoutUnit(asText(i.label) || key, asText(i.unit)), options: asTexts(i.options), unit: asText(i.unit) || undefined }, i, 'change');
        return nodes.length === 1 ? [{ ...nodes[0], ...when } as UiNode] : [{ type: 'box', direction: 'column', gap: 6, components: nodes, ...when } as UiNode];
      }
      case 'stat': return [{ type: 'stat', id: uid('s'), label: asText(i.label), ...(asText(i.unit) ? { unit: asText(i.unit) } : {}), ...(asText(i.icon) ? { icon: asText(i.icon) } : {}), bind: out({ value: formula(i.value, `Stat "${asText(i.label)}"`) }), ...when }];
      case 'progress': {
        const where = `Progress "${asText(i.label)}"`;
        const label = i.label ? `{{${out({ parts: template(i.label, where) })}}}` : undefined;
        return [{ type: 'progress', id: uid('p'), bind: out({ number: formula(i.value, where) }), maxBind: out({ number: formula(asText(i.max) || '100', where) }), variant: i.ring === true ? 'ring' : 'bar', ...(label ? { label } : {}), ...when }];
      }
      case 'chart': {
        const c = lists.find((l) => l.key.toLowerCase() === keyOf(i.of).toLowerCase());
        if (!c) { problem(`The chart "${asText(i.label)}" needs "of", the key of a collection (${lists.map((l) => l.key).join(', ') || 'there is none'}).`); return []; }
        const where = `Chart "${asText(i.label)}"`;
        const key = `_c${charts.length}`;
        const how = asText(i.how) || 'sum';
        charts.push({ key, of: c.key, by: asText(i.by) ? formula(i.by, where, c) : '', value: how === 'count' ? '1' : formula(i.value, where, c), how });
        return [{ type: 'card', ...when, components: [...(asText(i.label) ? [text(asText(i.label), 'subtitle')] : []), { type: 'chart', id: uid('c'), bind: key, kind: i.kind === 'line' || i.kind === 'donut' ? i.kind : 'bar', emptyText: T.noData }] }];
      }
      case 'image': return [{ type: 'image', bind: keyOf(i.key), height: 220, visibleWhen: when.visibleWhen ?? keyOf(i.key) }];
      case 'every': {
        const n = every.length;
        every.push({ do: effects(i.do, 'Repeated effects') });
        const active = out({ when: formula(asText(i.while) || 'true', '"while" of every') });
        return [{ type: 'timer', id: uid('t'), tickAction: `every${n}`, intervalMs: Math.round(clamp(i.seconds, 0.1, 86400, 1) * 1000), activeBind: active }];
      }
      case 'mirror': permissions.add('camera'); return [{ type: 'mirror' }];
      case 'collection': return collectionUi(i, listAt++);
      case 'timer': case 'stopwatch': case 'quiz': case 'flashcards': case 'hangman': case 'board': case 'keypad': return engineUi(i);
      default: problem(`Unknown item type "${asText(i.type)}".`); return [];
    }
  };

  const sectionUi = (items: Raw[]): UiNode[] => {
    const nodes: UiNode[] = [];
    for (let at = 0; at < items.length; at++) {
      if (items[at].type === 'button') {
        const made: { node: UiNode; label: string }[] = [];
        for (; items[at]?.type === 'button'; at++) {
          const b = items[at];
          const label = asText(b.text) || 'OK';
          const todo = effects(b.do, `Button "${label}"`);
          if (todo.length === 0 && problems.length === 0) problem(`Button "${label}" does nothing: put at least one effect in "do".`);
          buttons.push(todo);
          const parts = template(label, `Button "${label}"`);
          const shown = parts.some((x) => typeof x !== 'string') ? `{{${out({ parts })}}}` : label;
          made.push({ label, node: tap(shown, 'tap', { actionInput: { n: buttons.length - 1 }, ...(asText(b.icon) ? { icon: asText(b.icon) } : {}), ...(b.size === 'huge' ? { style: { fontSize: 30, padding: 44 } } : {}), variant: ['secondary', 'danger', 'ghost'].includes(asText(b.style)) ? asText(b.style) : 'primary', ...(asText(b.when) ? { visibleWhen: out({ when: formula(b.when, `Button "${label}"`) }) } : {}) }) });
        }
        at--;
        nodes.push(...buttonGrid(made));
      } else if (items[at].type === 'stat') {
        const stats: UiNode[] = [];
        for (; items[at]?.type === 'stat'; at++) stats.push(...itemUi(items[at]));
        at--;
        for (let k = 0; k < stats.length; k += 2) nodes.push(stats.length - k === 1 ? stats[k] : row(stats.slice(k, k + 2).map((s) => ({ ...s, layout: { flex: 1 } }) as UiNode)));
      } else nodes.push(...itemUi(items[at]));
    }
    return nodes;
  };

  if (sections.length === 0) return { ok: false, problem: 'The app has no "sections" with "items".' };
  // Campi in una scheda e risultati in un'altra: se c'è posto, tutto in una pagina.
  const heavy = (s: { items: Raw[] }) => s.items.some((i) => ['collection', 'quiz', 'flashcards', 'hangman', 'board', 'keypad'].includes(asText(i.type)));
  const together = sections.length > 1 && !sections.some(heavy) && all.length <= 18;
  const dropped: Raw[] = [];
  if (opts.salvage) {
    // Prova ogni pezzo da solo: quelli sbagliati si tolgono, purché resti il cuore dell'app.
    const main = (i: Raw) => !['text', 'stat', 'progress', 'chart', 'button', 'image'].includes(asText(i.type));
    const bad = new Set<Raw>();
    for (const s of sections) for (const i of s.items) {
      const partial = compileSpec({ ...spec, on_open: [], sections: [{ title: '', items: [i, ...all.filter((x) => x !== i && (x.type === 'input' || x.type === 'collection' || x.type === 'timer'))] }] }, { language: opts.language });
      if (!partial.ok && !main(i)) bad.add(i);
    }
    for (const s of sections) { dropped.push(...s.items.filter((i) => bad.has(i))); s.items = s.items.filter((i) => !bad.has(i)); }
    for (const i of dropped) doubts.push(`The ${asText(i.type)} "${asText(i.text ?? i.label ?? i.title).slice(0, 60)}" had errors and is missing from the app.`);
    const left = sections.flatMap((s) => s.items);
    if (dropped.length > 0 && (dropped.length > left.length || left.length === 0 || (!left.some(main) && !left.some((i) => i.type === 'button')))) return { ok: false, problem: 'Too many parts of the app are wrong.' };
    sections.splice(0, sections.length, ...sections.filter((s) => s.items.length > 0));
  }
  const pages = together
    ? [sections.flatMap((s) => [...(s.items.length > 1 ? [text(s.title, 'title')] : []), ...sectionUi(s.items)])]
    : sections.map((s) => sectionUi(s.items));
  const onOpen = effects(opening, 'on_open');
  for (const s of show) {
    if (/\b(pick|random|password)\s*\(/i.test(JSON.stringify(s))) { doubts.push('A text or stat contains pick, random or password: it would change at every touch. Choose in a button with "set", store the result in data, and show that key.'); break; }
  }
  // Due tasti uguali con effetti diversi: chi usa l'app non saprebbe quale premere.
  for (const s of sections) {
    const twins = s.items.filter((i) => i.type === 'button' && s.items.some((o) => o !== i && o.type === 'button' && asText(o.text).trim() === asText(i.text).trim() && JSON.stringify(o.do) !== JSON.stringify(i.do) && !(asText(o.when) && asText(i.when) && asText(o.when) !== asText(i.when) && !/[<>]/.test(asText(i.when)))));
    if (twins.length > 0) doubts.push(`Several buttons are all called "${asText(twins[0].text).trim()}" but do different things: name each one clearly, for example "+1 {teamA}" and "+1 {teamB}".`);
  }
  // Un dato mostrato che nulla può cambiare: l'app sembrerebbe ferma.
  const shownText = JSON.stringify([show, charts, buttons, every, engines, lists.map((l) => [l.fields, l.buttons, l.sort, l.where])]);
  for (const d of data) {
    const changes = everyEffect.some((e) => keyOf(e.key).toLowerCase() === d.key.toLowerCase() && !(e.act === 'set' && unquoted(e.to).replace(/^['"]|['"]$/g, '') === String(d.value)));
    const main = new RegExp(`"(e|value|when|number)":"[^"]*\\b${d.key}\\b`).test(shownText);
    const onlyReset = everyEffect.some((e) => keyOf(e.key).toLowerCase() === d.key.toLowerCase());
    if (!changes && main && (onlyReset || typeof d.value !== 'number' || d.value === 0 || new RegExp(`\\b${d.key}\\s*(==|!=)`).test(shownText))) {
      doubts.push(`"${d.key}" is shown but nothing ever changes it, so the app would stay still. Change it with a "set" effect in a button or in an "every" item, make it an input, or replace it with a formula.`);
    }
  }
  if (problems.length > 0) return { ok: false, problem: problems.slice(0, 8).join('\n- ') };

  const components: UiNode[] = [
    ...(pages.length > 1 ? [{ type: 'select', id: 'tabs', bind: '_tab', options: sections.map((s, n) => ({ label: s.title || String(n + 1), value: String(n) })) } as UiNode] : []),
    ...(pages.length > 1 ? pages.map((c, n): UiNode => ({ type: 'box', direction: 'column', gap: 14, visibleWhen: `_tab==${n}`, components: c })) : pages[0]),
    text('{{_note}}', 'caption', { layout: { textAlign: 'center' }, visibleWhen: '_note' }),
  ];
  const { how: _how, ...words } = T;
  const app = { name, t: words, derived, data, inputs: inputs.map(({ key, kind, value }) => ({ key, kind, value })), lists, show, charts, buttons, every, engines, best, onOpen };
  return {
    ok: true,
    doubts,
    module: {
      manifest: manifest([...permissions]),
      ui: { type: 'screen', title: name, onFocus: 'load', gap: 14, theme: themeFrom(color), components },
      code: `${keptSpec}const APP = ${JSON.stringify(app)};\n${RUNTIME_SOURCE}`,
    },
  };
}

/** La scheda da cui è nata un'app a blocchi, per poterla modificare. */
export function specOf(code: string): Record<string, unknown> | undefined {
  if (!code.startsWith(SPEC_MARK)) return undefined;
  try {
    return JSON.parse(code.slice(code.indexOf('{'), code.indexOf(';\nconst ')));
  } catch {
    return undefined;
  }
}
