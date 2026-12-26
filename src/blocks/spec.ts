import { SOUND_NAMES } from '../capabilities/soundSynth';
import { ICON_NAMES, obj, oneOf, type Schema } from '../ai/schemaKit';
import { ARCADE_KINDS } from './arcade';
import { BASE_EXAMPLES, closestRecipes } from './recipes';
import { hintsFor } from './intent';

/** La scheda che il modello compila: schema imposto durante la scrittura e istruzioni. */
const str = (max = 160): Schema => ({ type: 'string', maxLength: max });
const key: Schema = { type: 'string', pattern: '^[a-z][a-zA-Z0-9_]{0,24}$' };
const num: Schema = { type: 'number' };
const bool: Schema = { type: 'boolean' };
const icon = oneOf(...ICON_NAMES);
/** Minimi bassi: se il modello vuole chiudere un elenco e lo schema non glielo permette, scrive spazi all'infinito. */
const many = (items: Schema, min = 1, max = 40): Schema => ({ type: 'array', items, minItems: min, maxItems: max });
const kindOf = (tag: string) => (name: string, props: Record<string, Schema>, required: string[]): Schema =>
  obj({ [tag]: oneOf(name), ...props }, [tag, ...required]);
const item = kindOf('type');
const effect = kindOf('act');
const when = str();
const DO = many({ $ref: '#/$defs/effect' }, 1, 12);

const EFFECTS: Schema[] = [
  effect('set', { key, to: str(300), when }, ['key', 'to']),
  effect('add', { list: key, values: { type: 'object', additionalProperties: str() }, when }, ['list', 'values']),
  effect('clear', { list: key, when }, ['list']),
  effect('sound', { sound: str(500), loop: bool, when }, ['sound']),
  effect('stop_sound', { when }, []),
  effect('vibrate', { when }, []),
  effect('say', { text: str(400), when }, ['text']),
  effect('share', { text: str(400), when }, ['text']),
  effect('copy', { text: str(400), when }, ['text']),
  effect('notify', { title: str(), text: str(), after: str(), times: str(), when }, ['title', 'text', 'after']),
  effect('open', { url: str(300), when }, ['url']),
  effect('map', { place: str(), when }, ['place']),
  effect('call', { number: str(), when }, ['number']),
  effect('sms', { number: str(), text: str(400), when }, ['number', 'text']),
  effect('email', { to: str(), subject: str(), text: str(400), when }, ['to', 'subject', 'text']),
  effect('torch', { on: str(), when }, ['on']),
  effect('photo', { key, when }, ['key']),
  effect('scan', { key, when }, ['key']),
  effect('locate', { key, when }, ['key']),
  effect('sensor', { sensor: oneOf('tilt', 'shake', 'steps', 'noise', 'compass', 'light', 'pressure', 'motion', 'rotation'), key, when }, ['sensor', 'key']),
  effect('record', { key, on: str(), when }, ['key', 'on']),
  effect('play', { key, when }, ['key']),
  effect('goto', { section: str(), when }, ['section']),
];

const BUTTON = { text: str(80), icon, size: oneOf('normal', 'huge'), style: oneOf('primary', 'secondary', 'danger'), do: DO };
const FIELD = obj({ key, label: str(60), kind: oneOf('text', 'longtext', 'number', 'rating', 'date', 'time', 'choice', 'yesno', 'photo', 'location', 'audio', 'formula'), options: many(str(40), 2, 20), formula: str(300), unit: str(12) }, ['key', 'label', 'kind']);

const ITEMS: Schema[] = [
  item('text', { text: str(600), size: oneOf('small', 'normal', 'big', 'huge'), when }, ['text']),
  item('input', { key, label: str(80), kind: oneOf('text', 'longtext', 'number', 'date', 'yesno'), value: str(), unit: str(12), when }, ['key', 'label', 'kind']),
  item('input', { key, label: str(80), kind: oneOf('choice'), options: many(str(40), 2, 20), value: str(), when }, ['key', 'label', 'kind', 'options']),
  item('input', { key, label: str(80), kind: oneOf('slider'), min: num, max: num, step: num, value: str(), unit: str(12), when }, ['key', 'label', 'kind', 'min', 'max', 'step', 'value']),
  item('button', { ...BUTTON, when }, ['text', 'do']),
  item('stat', { label: str(60), value: str(300), unit: str(12), icon, when }, ['label', 'value']),
  item('progress', { label: str(100), value: str(300), max: str(300), ring: bool, when }, ['label', 'value', 'max']),
  item('chart', { label: str(80), of: key, kind: oneOf('bar', 'line', 'donut'), by: str(), value: str(300), how: oneOf('sum', 'avg', 'count', 'last'), when }, ['label', 'of', 'kind', 'by', 'value', 'how']),
  item('image', { key, when }, ['key']),
  item('every', { seconds: num, while: str(), do: DO }, ['seconds', 'while', 'do']),
  item('collection', {
    key, title: str(60), add_text: str(40), fields: many(FIELD, 1, 14), checkable: bool, sort_by: str(), descending: bool, only_if: str(),
    start: many({ type: 'object', additionalProperties: str(600) }, 0, 20), buttons: many(obj(BUTTON, ['text', 'do']), 0, 6),
  }, ['key', 'title', 'add_text', 'fields']),
  item('timer', { title: str(60), presets: many(obj({ label: str(40), seconds: num }, ['label', 'seconds']), 1, 16), do: DO }, ['title', 'presets', 'do']),
  item('timer', { title: str(60), phases: many(obj({ name: str(40), seconds: str() }, ['name', 'seconds']), 1, 20), rounds: str(), do: DO }, ['title', 'phases', 'rounds', 'do']),
  item('stopwatch', { title: str(60) }, []),
  item('quiz', { questions: many(obj({ q: str(200), a: str(80), wrong: many(str(80), 1, 3) }, ['q', 'a', 'wrong']), 1, 25), count: num }, ['questions']),
  item('flashcards', { from: key, ask: key, answer: key, count: num }, ['from', 'ask', 'answer']),
  item('hangman', { words: many(obj({ word: str(20), hint: str(80) }, ['word', 'hint']), 1, 30) }, ['words']),
  item('tic_tac_toe', { computer: bool }, ['computer']),
  item('connect_four', { computer: bool }, ['computer']),
  item('memory_pairs', { cards: str(40) }, ['cards']),
  item('drawing_board', { pieces: str(60), pitch: bool }, []),
  item('keypad', {}, []),
  item('mirror', {}, []),
  item('arcade', { kind: oneOf(...ARCADE_KINDS.filter((k) => k !== 'draw')), hero: str(8), good: str(30), bad: str(30), tilt: bool, speed: oneOf('slow', 'normal', 'fast') }, ['kind', 'hero', 'good', 'bad']),
];

export const specSchema: Schema = {
  ...obj(
    {
      plan: str(900),
      possible: bool,
      name: str(30),
      icon,
      color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
      data: many(obj({ key, value: str(200) }, ['key', 'value']), 0, 20),
      on_open: many({ $ref: '#/$defs/effect' }, 0, 6),
      sections: many(obj({ title: str(24), items: many({ $ref: '#/$defs/item' }, 1, 40) }, ['title', 'items']), 1, 5),
    },
    ['plan', 'possible', 'name', 'icon', 'color', 'data', 'sections']
  ),
  $defs: { item: { anyOf: ITEMS }, effect: { anyOf: EFFECTS } },
};

const LANGUAGES: Record<string, string> = { it: 'Italian', en: 'English', es: 'Spanish', fr: 'French', de: 'German' };

export function specSystemPrompt(language?: string): string {
  return `You design mobile apps by filling in a spec. A tested engine builds the app from it: you decide what the app contains and its rules, never code. You can invent any app by combining items, formulas and effects.

Reply with ONE JSON object, written compactly on a single line: { "plan", "possible", "name", "icon", "color", "data", "on_open"?, "sections" }.
- plan: under 100 words, without quotation marks or line breaks. First a checklist: every single thing the request mentions (who, what, how many, when, sounds, limits) and, for each, the item, field or effect that does it. Then the data and the formulas needed. Everything in the checklist must then really be in the sections.
- possible: true whenever the items below can give the user what they asked for, even in a simple form. false if the heart of the app cannot be built with them: live online data (weather, prices, news), controlling doors, cars or other devices, free 3D graphics. Never pretend: no simulated results.
- data: values that buttons change (counters, scores, the last result). Not needed for inputs and collections. All data is saved automatically.
- sections: 1 to 5 tabs, each with a title and items, shown from top to bottom.

# ITEMS
- text: "text" may contain formulas in braces: "Hello {name}, total {a + b} €". Without braces it is fixed text. size: small, normal, big, huge.
- input: a field the user fills in. "key" is its name in formulas. kind: text, longtext, number, date, yesno, choice (with options), slider (with min, max, step). Results update as the user types: no "calculate" button is needed.
- button: "do" is the list of effects run on tap. Neighbouring buttons form a grid. size huge: one very big button.
- stat: a big number with a label. progress: bar, or ring. "value" and "max" are formulas.
- collection: a list of things the user adds, edits, opens, searches and deletes. All of that, and its form, is built in: never add buttons or inputs for it. fields kinds: text, longtext, number, rating (1 to 5 stars), date, time (hour of the day, already set to now), choice (with options), yesno, photo, location, audio (a recording saved with add; it gets a play button), formula (computed from the other fields of the same row). checkable: rows can be ticked off, and formulas read it as done. sort_by: a formula on the row. only_if: shows only the rows where it is true. start: initial rows, only when the app needs ready content. buttons: extra buttons on an open row, whose formulas and effects use the fields of that row, for example call, say, share, or set a field.
- chart: draws a collection. "by" is the formula of the label (a date, a choice, a text), "value" the number, how: sum, avg, count or last for rows with the same label.
- timer: either "presets" (ready durations to choose from) or "phases" that follow one another, repeated "rounds" times. "seconds" of a phase is a formula, so it can read an input: "minutes * 60". Any sequence of timed steps (training intervals, guided breathing, work and break) is a timer with phases, never data with every. Start, pause, reset, the name of the current phase ("phase" in formulas), a sound at each change and the final alarm are built in; "do" runs at the end.
- stopwatch, with laps. keypad: a full pocket calculator.
- quiz: a multiple choice game on facts you write: at least 12 questions, each with q, a (the right answer) and 3 wrong answers. Questions, score, result and record are built in: add no data or buttons for them.
- flashcards: the same game on the user's own content: from = a collection, ask and answer = two of its fields.
- hangman: at least 15 words with hints. tic_tac_toe, connect_four: for two players, or against the phone when computer is true. memory_pairs: find the pairs, with 6 or 8 emojis in "cards", or the key of a collection with a photo field to play with the user's photos. drawing_board: draw with a finger in colours; "pieces" are emojis that can be dragged (players, furniture, pawns), "pitch" true draws a sports field. Each is complete by itself: rules, score and new game are built in.
- arcade: a complete action game, which must be the only item. kind: dodge (avoid what falls), catch (catch what falls), shoot (spaceship), flappy, runner (jump over obstacles), breakout, snake, tap (hit targets), maze. hero is one emoji; good and bad are a few emojis in one text, like '🍎🍌', that fit the theme. tilt true: the player moves by tilting the phone (not for flappy, runner, tap). Rules, score, levels, record and texts are built in.
- every: repeats effects every "seconds" while the formula "while" is true. For things that move or change by themselves.
- mirror: live front camera with a bright frame.
- image: shows the photo stored in "key" by the photo effect.
Any item may have "when": a formula. The item shows only while it is true.

# EFFECTS (in "do")
- set: changes the value of "key" the value of the formula "to". A fixed text needs quotes: "'red'". Effects run in order, each one seeing the previous results.
- add: adds a row to the collection "list"; "values" are formulas. clear: empties it.
- sound: one of ${SOUND_NAMES.join(', ')}; "tick 120 4" = metronome at 120 beats per minute in groups of 4 (looped); or a note "C4", or a melody "C4 E4 G4:2 - C5" (:2 lasts longer, - is a pause). loop repeats it until stop_sound. say: speaks the text aloud.
- vibrate, share, copy, open (url), call, sms, email, torch (on: formula), notify (after: formula in seconds; times: how many times, one every "after" seconds; it arrives even when the app is closed). map: opens the map at "place", a formula with a position or an address.
- photo, scan (QR and barcodes), locate (GPS position), sensor, record (on: true starts, false stops and stores) : store the result in "key". play: plays the recording in "key".
- sensor: reads the phone once, so repeat it with "every". tilt = degrees away from level (0 is level), shake = 0 still, over 8 when shaken, steps = adds the new steps to key, noise = loudness from 0 to 100, compass = degrees from north, light = lux, pressure = hPa, motion, rotation.
- goto: opens a section by title.
Any effect may have "when": it runs only if the formula is true.

# FORMULAS
Names of data, inputs and collections; numbers; texts in single quotes; + - * / % ^, == != < > <= >=, and, or, not.
Functions: if(test, a, b), round(x, decimals), floor, ceil, abs, sqrt, pow, min, max, random(from, to), pick('a', 'b', 'c') for a random choice, password(length, symbols), length(text), letter(text, n), repeat(text, n), contains(text, part), upper, lower, today(), days(date) = days from today to that date, days(from, to), daysleft(date), hoursleft(date), minutesleft(date) = the three parts of a countdown, distance(a, b) = metres between two positions, years(date) = age, adddays(date, n), month(date), monthname(date) = month and year for charts, weekday(date) from 1 Monday to 7, hour(), time(), clock(seconds) = mm:ss, now() = seconds with decimals, to measure the time between two taps, installment(amount, yearlyRate, months) for loans.
On a collection, with an optional condition on the row: count(books), count(books, done), sum(books.pages, rating >= 4), avg, min, max, last(weights.kg), list(books.title), pick(books.title) for a random one, nth(books.title, step) for the one in position step (from 1): to go through a list one at a time.
Options are compared with their exact text. There are no other functions, no variables of your own and no statements.

# DESIGN RULES
- The examples below show how things are built. Never copy their texts, colours, amounts or limits: take them from the request and from real life. Traffic lights are red, green, yellow; a card game ends at its own score.
- Points that people win in a real game are typed in or added with buttons like +1, never random.
- Every key shown must be changed by something: a button, an input, or "every" when it must change by itself. A result that follows from other values is never data: write its formula where it is shown.
- To add to a number, set it to itself plus the new amount: "total + amount".
- What happens day by day (water, habits, moods, expenses) is a collection with a date field, so that yesterday stays separate from today: today's total is sum(drinks.ml, days(day) == 0). Quick buttons use add with day: "today()".
- To choose at random from the user's own list: pick(dishes.name).
- Keep inputs, buttons and the results they produce in the same section. Use more sections only for clearly separate parts, such as a list and its statistics.
- Days passed since a date: days(date, today()). Days left to a date: days(date).
- Percentages: 100 * part / total.
- Positions, photos and dates of saved things are fields of a collection, never typed by hand.
- yesno fields are true or false. For "to do" and "done" use checkable instead.

# QUALITY
First of all give the user exactly what they asked for, directly on the first section: a piano is keys that play, a counter is a number that goes up. Then make the app complete and useful: fitting fields, totals, a chart when numbers are collected over time, clear labels with units, an emoji where it helps. Explain results in words with if(). Write every visible text in ${LANGUAGES[language ?? ''] ?? 'the language of the request'}; keys stay in English.

# EXAMPLES
${BASE_EXAMPLES.map(([request, spec]) => `Request: ${request}\n${JSON.stringify(spec)}`).join('\n\n')}`;
}

// Senza la data di oggi il modello inventa l'anno di "entro il 14 febbraio".
const todayIs = (): string => { const d = new Date(); return `Today is ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}: a date without a year is the next one to come. `; };

export const specCreatePrompt = (request: string): string => {
  const near = closestRecipes(request);
  const models = near.map((r) => `Request: ${r.request}\n${JSON.stringify(r.spec)}`).join('\n\n');
  return `${near.length > 0 ? `These apps are tested and close to the next request. Reuse their structure where it fits, but change names, texts, contents, fields and rules to what this user asks for:\n\n${models}\n\n` : ''}${todayIs()}Now the request to build. Think of everything it mentions and give each part its place in the app.\nRequest: ${request.trim()}${hintsFor(request)}`;
};
export const specRefinePrompt = (spec: unknown, request: string): string =>
  `This is the spec of an existing app:\n${JSON.stringify(spec)}\n\n${todayIs()}Change it as follows:\n${request.trim()}\n\nReturn the complete updated spec. Keep the keys of data, inputs, collections and fields: the user already has data in them.`;
export const specRepairPrompt = (problem: string): string =>
  `The engine found these problems in the spec:\n- ${problem}\n\nReturn the complete spec with all of them fixed. Keep everything that already works exactly as it is, and do not add anything else. "plan": a few words on what you change, without quotation marks.`;
