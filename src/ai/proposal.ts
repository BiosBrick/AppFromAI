import { builtInto, GAME_GUIDE } from '../blocks/pieces';
import { parseModelJson } from './parseResponse';
import { chat, type ProviderConfig } from './providers';
import { obj, oneOf, type Schema } from './schemaKit';

/** Ciò che l'AI ha capito, mostrato all'utente prima di costruire. */
export type Proposal = {
  name: string;
  /** Cosa farà l'app, un punto per funzione. */
  points: string[];
  /** Aggiunte possibili, che l'utente può accettare con un tocco. */
  ideas: string[];
  /** Parti della richiesta che un telefono, o questa app, non può fare. */
  cannot: { words: string; limit: Limit }[];
};

type AskOptions = { provider: ProviderConfig; language?: string; signal?: AbortSignal };

const text = (max: number): Schema => ({ type: 'string', maxLength: max });
const list = (min: number, max: number, size: number): Schema => ({ type: 'array', items: text(size), minItems: min, maxItems: max });
/** Ciò che un'app sul telefono non può fare. Il modello sceglie da qui: a parole sue inventava limiti inesistenti. */
export const LIMITS = ['live_internet_data', 'controls_other_devices', 'reads_other_apps', 'recognises_photo_content', 'draws_over_live_camera', '3d_graphics'] as const;
export type Limit = (typeof LIMITS)[number];

/** `asked` va prima dei punti: elencando le parole della richiesta il modello ne dimentica meno. */
const PROPOSAL = obj({
  asked: { type: 'array', minItems: 1, maxItems: 12, items: obj({ words: text(80), needs: oneOf('phone', ...LIMITS) }, ['words', 'needs']) },
  name: text(30), points: list(1, 8, 160), ideas: list(2, 4, 80),
}, ['asked', 'name', 'points', 'ideas']);
const CHECK = obj({ checks: { type: 'array', minItems: 1, maxItems: 12, items: obj({ n: { type: 'integer' }, where: text(120), present: { type: 'boolean' } }, ['n', 'where', 'present']) } }, ['checks']);

const LANGUAGES: Record<string, string> = { it: 'Italian', en: 'English', es: 'Spanish', fr: 'French', de: 'German' };

const EXAMPLE = {
  asked: [{ words: 'who starts', needs: 'phone' }, { words: 'how long each one thinks', needs: 'phone' }, { words: 'buy the snacks online', needs: 'live_internet_data' }],
  name: 'Game Night',
  points: ['You write the names of the players; the list stays saved for next time', 'A button draws who starts and says the name aloud', 'Each player has a clock that runs only during their turn: one tap passes to the next', 'At the end you see how long each player has thought, from the slowest to the fastest'],
  ideas: ['A sound when a turn is too long', 'Who won each evening', 'A photo of the final board'],
};

const proposalPrompt = (language = 'en') => `You help a person describe the small phone app they want. You do not build it yet: you tell them what you understood, so that they can confirm or correct it. Write in ${LANGUAGES[language] ?? 'English'}, for someone who is not a technician.

Reply with ONE JSON object, compact, on a single line: { "asked", "name", "points", "ideas" }.
- asked: every separate thing the request names, copied in its own words: each object, action, person, number, sound, rule. Forget none. "needs" is almost always "phone": the phone alone can do it, also with its microphone, camera, GPS and sensors, or with what the person writes. Only for real impossibilities: live_internet_data (weather, stock prices, news, results; never the person's own costs, consumption or distances, which they write themselves), controls_other_devices (gates, cars, televisions, lights), reads_other_apps, recognises_photo_content, draws_over_live_camera (a transparent picture or outline while taking a photo), 3d_graphics.
- name: a short name for the app.
- points: only for what needs "phone". What the app will do, one function for each point, from the most important. Short concrete sentences that say what the person sees, touches, writes or hears: "Three timers together, each with its own name and minutes", not "Timer management". Every entry of "asked" must be covered, with its numbers, names, limits and sounds. When the phone can measure or do something by itself (loudness and snoring with the microphone, tilt, shake, steps, position, time), the app does it: never ask the person to type it. Where the request is unclear choose the most likely meaning and say it plainly, so that the person can correct it. Add nothing that was not asked, except what the app cannot work without. Simple requests need only 2 to 4 points.
- ideas: 2 to 4 useful additions the person did not ask for, 3 to 7 words each, that the app can do.

The app can use: texts, fields, buttons, lists with photos, dates, times, places and voice notes, totals and charts, timers and reminders, sounds, spoken voice, vibration, camera, GPS and maps, tilt, shake, steps, loudness, compass, QR codes, sharing, torch, quizzes and simple 2D games. Data stays on the phone.

${GAME_GUIDE}

Example. Request: referee for our board game nights, who starts, how long each one thinks, and buy the snacks online
${JSON.stringify(EXAMPLE)}
(In your reply every text except "needs" is in ${LANGUAGES[language] ?? 'English'}.)`;

const clean = (v: unknown, max: number): string[] =>
  Array.isArray(v) ? [...new Set(v.map((t) => String(t ?? '').replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').trim()).filter(Boolean))].slice(0, max) : [];

const plain = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function readProposal(reply: string): Proposal | undefined {
  try {
    const raw = parseModelJson(reply) as Record<string, unknown>;
    const points = clean(raw.points, 8);
    const cannot = (Array.isArray(raw.asked) ? raw.asked : []).flatMap((a: { words?: unknown; needs?: unknown }) => {
      const limit = LIMITS.find((l) => l === a?.needs);
      return limit ? [{ words: String(a.words ?? '').trim(), limit }] : [];
    }).slice(0, 3);
    // Il modello a volte promette comunque ciò che ha appena segnato come impossibile.
    const stems = (t: string) => plain(t).split(' ').filter((w) => w.length > 3).map((w) => w.slice(0, 5));
    const promised = (p: string) => cannot.some((c) => {
      // Una parola corta come "3D" non si riconosce dalle radici.
      if (c.limit === '3d_graphics' && /\b3\s?d\b|tridimens|three.dimens|dreidimens/i.test(p) && !/stamp|print|impr[ei]|druck|filament|\b2\s?d\b/i.test(p)) return true;
      const hard = stems(c.words); const said = plain(p); return hard.length > 0 && hard.filter((w) => ` ${said}`.includes(` ${w.slice(0, 4)}`)).length * 2 >= hard.length; });
    if (points.length === 0) return undefined;
    // "Non è possibile senza dati esterni" non è una cosa che l'app fa.
    const refusal = (p: string) => cannot.length > 0 && /non (è|e'|sarà) possibile|impossibile|\b(is not|isn't) possible|impossible|no es posible|imposible|pas possible|nicht möglich|unmöglich/i.test(p);
    points.splice(0, points.length, ...points.filter((p) => !promised(p) && !refusal(p)));
    const known = new Set(points.map((p) => p.toLowerCase()));
    return { name: String(raw.name ?? '').trim().slice(0, 30), points, ideas: clean(raw.ideas, 4).filter((i) => i.length < 80 && !known.has(i.toLowerCase())), cannot };
  } catch {
    return undefined;
  }
}

/** Chiede all'AI cosa costruirebbe. Con `before` e `change` corregge la proposta precedente. */
export async function proposeApp(request: string, opts: AskOptions, before?: Proposal, change?: string): Promise<Proposal | undefined> {
  const content = before && change
    ? `Request: ${request}\n\nYou proposed:\n${JSON.stringify({ name: before.name, points: before.points })}\n\nThe person answers: ${change}\n\nWrite the whole proposal again with what they said applied. Keep every other point exactly as it is.`
    : `Request: ${request}`;
  let refused: Proposal | undefined;
  for (const attempt of [1, 2]) {
    // Prima di dire di no a tutta la richiesta si chiede un secondo parere: spesso i dati li può scrivere la persona.
    const again = refused ? '\n\nIn an earlier reply you marked all of this as impossible. Think again: if the person can write the figures or the data themselves (their own costs, prices they know, distances, results they saw), propose an app where they write them and the phone does the rest, and use "phone". If it makes sense only with something the phone cannot do, mark it as impossible again.' : '';
    const found = readProposal(await chat(opts.provider, { system: proposalPrompt(opts.language), messages: [{ role: 'user', content: content + again }], schema: PROPOSAL, maxTokens: 1_200, attempt, signal: opts.signal }));
    if (found && found.points.length > 0) return found;
    refused = found ?? refused;
  }
  return refused;
}

/** La richiesta da costruire: le parole dell'utente più i punti che ha confermato. */
export const confirmedRequest = (request: string, points: string[]): string =>
  `${request.trim()}\n\nThe user confirmed exactly these points. Every one must really work in the app:\n${points.map((p, i) => `${i + 1}. ${p}`).join('\n')}`;

/** Controlla la scheda dell'app punto per punto e restituisce quelli che mancano. Nel dubbio non segnala nulla. */
export async function missingPoints(points: string[], spec: unknown, opts: AskOptions): Promise<string[]> {
  if (points.length === 0) return [];
  const content = `This is the spec of a phone app:\n${JSON.stringify({ ...(spec as object), plan: undefined })}\n\nThe user was promised these points:\n${points.map((p, i) => `${i + 1}. ${p}`).join('\n')}`;
  const known = builtInto(spec);
  const extra = known.length > 0 ? `\n\nThe spec only names these items, but the engine that builds the app already gives them all of this, tested and working:\n${known.map((k) => `- ${k}`).join('\n')}` : '';
  const system = `You check a phone app against what was promised to the user. For each point, in order, look for the item, field, formula or effect that does it. "where": copy its key or label from the spec, or say what is missing. "present": false only when no part of the spec does it, or when it clearly does something else. A label or a text that only talks about it is not enough. Collections already include adding, editing, searching and deleting. All data is saved automatically, and every formula is calculated again each time the app is opened or touched. What the engine already gives counts as present, also when the point uses other words for it. Reply with ONE JSON object, compact, on a single line: { "checks": [{ "n", "where", "present" }] }, one check for each point.`;
  try {
    const reply = parseModelJson(await chat(opts.provider, { system, messages: [{ role: 'user', content: content + extra }], schema: CHECK, maxTokens: 1_200, signal: opts.signal })) as { checks?: { n?: number; present?: boolean }[] };
    const absent = new Set((reply.checks ?? []).filter((c) => c.present === false).map((c) => c.n));
    return points.filter((_, i) => absent.has(i + 1));
  } catch (e) {
    if (opts.signal?.aborted) throw e;
    return [];
  }
}
