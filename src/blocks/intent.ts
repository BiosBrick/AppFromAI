import { SOUNDING } from './pieces';

/**
 * Parole della richiesta che indicano un pezzo preciso: il modello riceve il suggerimento prima
 * di scrivere e, se lo ignora, una correzione. Vale più di qualsiasi istruzione generica.
 */
type Clue = { words: RegExp; items?: string[]; effects?: string[]; fields?: string[]; use: string };

const CLUES: Clue[] = [
  { words: /livell[ao]\b|dritt[oiae]\b.*(quadr|mensol)|\bspirit level|wasserwaage/i, effects: ['sensor'], use: 'the "sensor" effect with sensor "tilt", repeated by "every"' },
  { words: /fonometr|decibel|quanto (rumore|urla|russ\w*)|\bruss(a|are|o)\b|\bsnor(e|es|ing)\b|noise meter|sound level/i, effects: ['sensor'], use: 'the "sensor" effect with sensor "noise", repeated by "every"' },
  { words: /\bpassi\b|contapass|step counter|pedometer/i, effects: ['sensor'], use: 'the "sensor" effect with sensor "steps", repeated by "every"' },
  { words: /scuot|\bshake/i, effects: ['sensor'], use: 'the "sensor" effect with sensor "shake", repeated by "every"' },
  { words: /specchi|\bmirror|spiegel|miroir|espejo/i, items: ['mirror'], use: 'the "mirror" item' },
  { words: /metronom/i, effects: ['sound'], use: 'the "sound" effect with the looped sound "tick {bpm} {beats}"' },
  { words: /torcia|\bflash\b|flashlight|\btorch|linterna|lampe torche|taschenlampe/i, effects: ['torch'], use: 'the "torch" effect, repeated by "every" if it has to blink' },
  { words: /\bfoto|photo|fotograf|scatt[oa]|picture/i, effects: ['photo'], fields: ['photo'], use: 'a "photo" field of a collection, or the "photo" effect' },
  { words: /codic[ei] a barre|barcode|qr\b|scansion|scanner|código de barras|code.barres/i, effects: ['scan'], use: 'the "scan" effect, then "add" to store the code in a collection' },
  { words: /\bgps\b|posizion[ei] (gps|attual)|dove (ho|mi|sono)|parchegg|parking|parked|coordinate|\blocation\b|ubicación/i, effects: ['locate'], fields: ['location'], use: 'a "location" field of a collection, or the "locate" effect' },
  { words: /suon[oia]|verso degli|versi degli|\bsound|music|piano(forte)?\b|tambur|batteria music|xilofono|\bnote music|melodi|sonido|klang/i, effects: ['sound', 'say'], items: SOUNDING, use: 'the "sound" effect, or "say" for noises that are not in its list' },
  { words: /a voce|ad alta voce|\bparla|pronunci|\bspeak|\baloud|text.to.speech|en voz alta/i, effects: ['say'], use: 'the "say" effect' },
  { words: /vibr/i, effects: ['vibrate'], use: 'the "vibrate" effect' },
  { words: /microfono|registrat\w+ (di )?(idee |note |messaggi )?(audio|voc)|registr\w+ (la |un |una )?(audio|voce|vocal)|nota vocale|note vocali|voice (note|memo)/i, effects: ['record'], use: 'two buttons with the "record" effect (on: true, then on: false) and one with "play"' },
  { words: /bussola|compass|brújula|boussole|kompass/i, effects: ['sensor'], use: 'the "sensor" effect with sensor "compass", repeated by "every"' },
  { words: /inclinando|movimento del telefono/i, effects: ['sensor'], use: 'the "sensor" effect with sensor "motion", repeated by "every"' },
  { words: /grafic[oi]|\bchart|\bgraph|gráfic|diagramm/i, items: ['chart'], use: 'a "chart" item' },
  { words: /notific|ricord(a|ami|armi)\b|avvis(a|ami|armi)\b|promemoria|remind|recordator|rappel|erinner/i, effects: ['notify'], items: ['timer'], use: 'the "notify" effect' },
  { words: /forza (4|quattro)|connect (4|four)|cuatro en raya|puissance 4|vier gewinnt/i, items: ['connect_four'], use: 'only the "connect_four" item' },
  { words: /\btris\b|tic.?tac.?toe|tres en raya|morpion/i, items: ['tic_tac_toe'], use: 'only the "tic_tac_toe" item' },
  { words: /impiccato|hangman|ahorcado|\bpendu\b|galgenmännchen/i, items: ['hangman'], use: 'only the "hangman" item' },
  { words: /\bmemory\b|memorizz\w+ (le )?coppie|trova (le )?coppie|matching pairs/i, items: ['memory_pairs'], use: 'the "memory_pairs" item (to play with the user\'s own photos, "cards" is the key of a collection with a photo field)' },
  { words: /lavagn|\bdisegn(a|are|o con|ino)\b|\bdraw(ing)?\b|dibuj|dessin|zeichnen/i, items: ['drawing_board'], use: 'only the "drawing_board" item' },
  { words: /serpente|\bsnake\b/i, items: ['arcade'], use: 'only the "arcade" item with kind "snake"' },
  { words: /labirint|\bmaze\b|laberinto|labyrinth/i, items: ['arcade'], use: 'only the "arcade" item with kind "maze"' },
  { words: /flashcard|schede (per|di) (studi|impar)|vocabol|ripass/i, items: ['flashcards', 'quiz'], use: 'a collection with the "flashcards" item' },
  { words: /\bquiz\b|trivia/i, items: ['quiz', 'flashcards'], use: 'the "quiz" item with at least 12 correct questions' },
  { words: /calcolatrice|\bcalculator\b|calculadora|calculatrice|taschenrechner/i, items: ['keypad', 'input'], use: 'the "keypad" item for a normal calculator' },
  { words: /cronometr|stopwatch/i, items: ['stopwatch', 'timer'], use: 'the "stopwatch" item, or "timer" when durations are given' },
  { words: /\btimer\b|pomodoro|respir|meditaz|interval/i, items: ['timer', 'every'], use: 'the "timer" item' },
  { words: /non dimentic|scadenz|ogni quanto|quando (cambiar|annaffiar|far)/i, fields: ['date'], use: 'a collection with a "date" field and a formula field with the days left' },
];

const cluesOf = (request: string) => CLUES.filter((c) => c.words.test(request));

export function hintsFor(request: string): string {
  const uses = cluesOf(request).map((c) => c.use);
  return uses.length > 0 ? `\nThis app needs: ${uses.join('; ')}.` : '';
}

/** Giochi già pronti: se la richiesta li nomina, il modello non può sceglierne un altro. */
const READY: [RegExp, Record<string, unknown>][] = [
  ['connect_four', { type: 'connect_four', computer: true }], ['tic_tac_toe', { type: 'tic_tac_toe', computer: true }], ['drawing_board', { type: 'drawing_board' }],
  ['memory_pairs', { type: 'memory_pairs', cards: '🐶🐱🦊🐻🐼🐸🦁🐵' }], ['kind "snake"', { type: 'arcade', kind: 'snake', hero: '🐍', good: '🍎' }], ['kind "maze"', { type: 'arcade', kind: 'maze', hero: '🐭', good: '🧀' }],
].map(([name, item]) => [CLUES.find((c) => c.use.includes(name as string))!.words, item as Record<string, unknown>]);
const GAMES = ['connect_four', 'tic_tac_toe', 'memory_pairs', 'drawing_board', 'arcade', 'hangman'];

function turnTilt<T>(spec: T): T {
  const sections = (spec as { sections?: { items?: Record<string, unknown>[] }[] }).sections;
  if (!Array.isArray(sections)) return spec;
  return { ...spec, sections: sections.map((s) => ({ ...s, items: (s.items ?? []).map((i) => (i.type === 'arcade' ? { ...i, tilt: true } : i)) })) };
}

function shooting<T>(spec: T): T {
  const sections = (spec as { sections?: { items?: Record<string, unknown>[] }[] }).sections;
  if (!Array.isArray(sections)) return spec;
  const ship = (i: Record<string, unknown>) => (/[🚀🛸✈🛩🚁]/u.test(`${i.good}${i.hero}`) ? (`${i.hero}`.match(/[🚀🛸✈🛩🚁]/u) ? i.hero : '🚀') : i.hero);
  return { ...spec, sections: sections.map((s) => ({ ...s, items: (s.items ?? []).map((i) => (i.type === 'arcade' && i.kind === 'dodge' ? { ...i, kind: 'shoot', hero: ship(i), bad: i.bad || i.good } : i)) })) };
}

export function withRightGame<T>(request: string, spec: T): T {
  // "inclinando il telefono": il gioco pronto lo sa già fare, basta chiederglielo.
  if (/inclin|tilt|muovendo il telefono|neig(en|e)\b/i.test(request)) spec = turnTilt(spec);
  // "Spara agli alieni" con un gioco in cui si schiva: è un altro gioco.
  if (/\bspar(a|are|o|ando)\b|\bshoot|space invaders|\bdispar(a|ar)\b/i.test(request) && !/schiv|\bevit|scapp|dodg|avoid|escap|esquiv/i.test(request)) spec = shooting(spec);
  const wanted = READY.filter(([words]) => words.test(request));
  const sections = (spec as { sections?: { items?: Record<string, unknown>[] }[] }).sections;
  if (wanted.length !== 1 || !Array.isArray(sections)) return spec;
  const item: Record<string, unknown> = { ...wanted[0][1], ...(wanted[0][1].type === 'arcade' && /inclin|tilt|muovendo il telefono/i.test(request) ? { tilt: true } : {}) };
  const right = (i: Record<string, unknown>) => i.type === item.type && (!item.kind || i.kind === item.kind);
  if (sections.some((s) => s.items?.some(right))) return spec;
  let put = false;
  const swapped = sections.map((s) => ({ ...s, items: (s.items ?? []).flatMap((i) => (!GAMES.includes(String(i.type)) ? [i] : put ? [] : ((put = true), [item]))) }));
  return put ? { ...spec, sections: swapped } : spec;
}

/** "set x to shake" vuol dire leggere il sensore: diventa l'effetto giusto, se "shake" non è un nome dell'app. */
export function withRealSensors<T>(spec: T): T {
  const own = new Set([...JSON.stringify(spec).matchAll(/"key":"(\w+)"/g)].map((m) => m[1]));
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (!v || typeof v !== 'object') return v;
    const e = v as Record<string, unknown>;
    const sensor = e.act === 'set' ? /^\s*(?:sensors?\.)?(tilt|shake|steps|noise|compass|light|pressure)(?:\(\))?\s*$/.exec(String(e.to ?? ''))?.[1] : undefined;
    if (sensor && !own.has(sensor)) return { act: 'sensor', sensor, key: e.key, ...(e.when ? { when: e.when } : {}) };
    return Object.fromEntries(Object.entries(e).map(([k, x]) => [k, walk(x)]));
  };
  return walk(spec) as T;
}

/** Ciò che la richiesta nomina e la scheda non usa. */
export function missingFrom(request: string, spec: unknown): string[] {
  // Nel piano il modello ragiona: "non simulo nulla" non è un difetto dell'app.
  const text = JSON.stringify({ ...(spec as object), plan: undefined });
  const has = (key: string, values: string[] = []) => values.some((v) => new RegExp(`"${key}"\\s*:\\s*"${v}"`).test(text));
  const scores = /punteggi|segnapunti|\bpunti\b|\bscore/i.test(request) && !/dad[oi]|\bdice|casual|random|gioco di fortuna/i.test(request);
  const invented = scores && [...text.matchAll(/"key":"(\w+)","to":"(\w+) \+ random/g)].some((m) => m[1] === m[2]);
  // Aprire davvero un cancello non è possibile: meglio dirlo che fingere.
  const faked = /\b(simula|simulat|simulaz|simulazione|fingi|pretend|fake)\w*/i.test(text) && !/simul|finta|fake|scherz/i.test(request);
  // Il timer e i giochi hanno i loro suoni, ma non la pioggia, la musica o il verso di un animale.
  const special = /(suon\w*|rumor\w*|sounds?|noises?)\s+(\S+\s+){0,2}(\S+')?(piogg|mare\b|onde\b|ocean|vento\b|rain|wind\b|sea\b|waves?\b|piano\b)|\b(rain|ocean|wind|sea|waves?)\s+(sound|noise)|\bvers[oi] (d(i|el|ei|ella|ello|elle|egli)\b|dell')|rumore bianco|white noise|\b(con|with|ascolt\w*|play\w*)\s+(\S+\s+)?(music|melodi)|(music|melodi)\S*\s+(di sottofondo|rilassant)|(background|relaxing) music|pianoforte|tambur|xilofono/i.test(request);
  const still = has('type', ['drawing_board']) && !/"pieces":"[^"]/.test(text) && /spost|trascin|pedin|giocator|\bmove|\bdrag/i.test(request);
  return [...(still ? ['The user wants to move things on the board: list them as emojis in "pieces" of drawing_board.'] : []), ...(faked ? ['The app only simulates something. Use the real function of the phone (sensor, sound, notify, map…) instead of a button that simulates it.'] : []), ...(invented ? ['The points come from a real game: never add random points. Let people type them in or use buttons like +1, for each side.'] : []), ...cluesOf(request)
    .filter((c) => !(c.effects?.includes('sensor') && has('type', ['arcade'])))
    // "Lo detto a voce", "registro la voce": è l'utente che parla, non l'app.
    .filter((c) => !(c.use.startsWith('the "say"') && /\b(dett(o|a|are|ando)|registr\w*|dictat\w*|record\w*|not[ae] vocal\w*)\b/i.test(request) && (has('kind', ['audio']) || has('act', ['record']))))
    // "Il microfono misura il rumore": è un sensore, non una registrazione.
    .filter((c) => !(c.effects?.includes('record') && has('sensor', ['noise'])))
    .filter((c) => !(c.items !== SOUNDING || !special ? has('type', c.items) : false) && !has('act', c.effects) && !has('kind', c.fields))
    .map((c) => `The user asked for something that needs ${c.use}, but the app does not have it.`)];
}
