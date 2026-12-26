/**
 * Cosa fanno da soli i pezzi già pronti. La scheda dell'app ne riporta solo il nome: senza questo
 * elenco chi controlla l'app crede che manchi ciò che c'è, e chi la propone promette altro.
 */
const PLAY = 'score, levels that get faster, sounds, "game over" and the best score, which stays saved';
const LIVES = `three lives; ${PLAY}`;
const ARCADE: Record<string, string> = {
  dodge: `the player drags the hero with a finger to avoid what falls and to take the good things; ${LIVES}`,
  catch: `the player drags the hero with a finger to catch what falls, and may have to avoid some things; ${LIVES}`,
  shoot: `a spaceship dragged with a finger, firing by itself at the enemies that come down; ${LIVES}`,
  flappy: `each tap makes the hero fly up between the obstacles, and one hit ends the game; ${PLAY}`,
  runner: `the hero runs by itself and a tap makes it jump over obstacles that arrive at random; ${LIVES}`,
  breakout: `a paddle dragged with a finger bounces the ball that breaks the bricks, and new bricks come when they are finished; ${LIVES}`,
  snake: `a swipe turns the snake, which moves by itself, grows and earns points when it eats, and dies against a wall or itself; ${PLAY}`,
  tap: `targets appear and must be tapped before they vanish, and there may be some that must not be touched; ${LIVES}`,
  maze: 'a swipe moves the hero through a maze to the exit; each exit gives a point, a sound, a new level and a new maze, always different',
};
const PIECES: Record<string, string> = {
  tic_tac_toe: 'the 3 x 3 board, for two players on the same phone or for one player against the phone, never both; it says whose turn it is and who wins, counts the games won, plays a sound at the end and has a new game button',
  connect_four: 'the 7 x 6 board where discs fall, for two players on the same phone or for one player against the phone, never both; it says whose turn it is and who wins, counts the games won, plays a sound at the end and has a new game button',
  memory_pairs: 'covered cards to turn two at a time to find the pairs, with the number of moves, sounds, the best result saved and a new game button',
  hangman: 'a hidden word with a hint, a button for every letter (nothing to type), seven lives, the letters found that appear in the word, won or lost with a sound, and a new game button',
  quiz: 'one question at a time with up to four answers to tap, right or wrong said at once with a sound, the score always visible, the final result and the best score saved',
  flashcards: 'a quiz made with what the user saved: one question at a time with answers to tap, right or wrong with a sound, the score, the final result and the best score saved',
  drawing_board: 'a full screen board where the finger draws lines as it moves, with seven colours to choose, a button that clears everything, and pieces that can be dragged when the app needs them',
  keypad: 'a complete calculator: display, digits, + - × ÷, percent, brackets, delete, clear and the = key that gives the result',
  timer: 'a ring with the time left, the name of the current step, the round it is at ("Round 2/8"), start, pause and reset, a sound and a vibration at every change and an alarm at the end',
  stopwatch: 'the time running in tenths of a second, start, pause and reset, and the list of laps',
  mirror: 'the front camera live, like a mirror, with a bright frame',
};
const GAMES = ['tic_tac_toe', 'connect_four', 'memory_pairs', 'hangman', 'quiz', 'drawing_board'];
/** Pezzi che suonano senza che la scheda lo dica. */
export const SOUNDING = ['arcade', 'timer', 'quiz', 'flashcards', 'hangman', 'tic_tac_toe', 'connect_four', 'memory_pairs'];

/** Giochi che si guidano anche inclinando il telefono: negli altri si tocca soltanto. */
export const TILTING = ['snake', 'maze', 'dodge', 'catch', 'shoot', 'breakout'];

type Item = { type?: unknown; kind?: unknown; tilt?: unknown; computer?: unknown; key?: unknown; title?: unknown };
const itemsOf = (spec: unknown): Item[] => {
  const sections = (spec as { sections?: unknown } | null)?.sections;
  return Array.isArray(sections) ? sections.flatMap((s: { items?: unknown } | null) => (Array.isArray(s?.items) ? (s.items as Item[]).filter((i) => i && typeof i === 'object') : [])) : [];
};

/** Ciò che questa app fa già, anche se la scheda non lo dice. */
export function builtInto(spec: unknown): string[] {
  const out = new Set<string>();
  for (const i of itemsOf(spec)) {
    const type = String(i.type);
    const does = type === 'arcade' ? ARCADE[String(i.kind)] : PIECES[type];
    if (type === 'collection') { out.add(`collection "${String(i.title || i.key)}": the list of its saved rows with their values, a form that asks for every field (a "photo" field opens the camera), all the details and photos of a row when it is touched, editing and deleting; everything stays saved on the phone`); continue; }
    if (does && 'computer' in i && ['tic_tac_toe', 'connect_four'].includes(type)) { out.add(`${type}: ${does.replace('for two players on the same phone or for one player against the phone, never both', i.computer === true ? 'for one player against the phone' : 'for two players on the same phone')}`); continue; }
    if (does) out.add(`${type}${type === 'arcade' ? ` ${String(i.kind)}` : ''}: ${does}${i.tilt === true && TILTING.includes(String(i.kind)) ? '; tilting the phone moves the hero instead of the finger' : ''}`);
  }
  return [...out];
}

/** Per la proposta: i giochi sono già fatti, e si può promettere solo ciò che fanno. */
export const GAME_GUIDE = `Games are ready-made and cannot be changed, except for the theme (hero, objects, words, questions, colours). When the request is one of these, the points describe it exactly as it is here and promise nothing else:
${[...GAMES.map((g) => [g.replace(/_/g, ' '), PIECES[g]]), ...Object.entries(ARCADE).map(([k, v]) => [`${k} game`, v.replace(`; ${LIVES}`, ' (*)').replace(`; ${PLAY}`, ' (**)')])].map(([k, v]) => `- ${k}: ${v}`).join('\n')}
(**) also has ${PLAY}. (*) has the same and three lives. A hero that jumps is the runner game, one that shoots is the shoot game.`;
