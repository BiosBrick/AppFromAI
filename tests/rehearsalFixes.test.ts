import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { generateModule, type GenerationProgress } from '../src/ai/aiClient';
import { missingPoints, proposeApp, readProposal } from '../src/ai/proposal';
import { compileSpec, withoutPieces } from '../src/blocks/compile';
import { missingFrom, withRightGame } from '../src/blocks/intent';
import { builtInto } from '../src/blocks/pieces';
import { smokeTestModule } from '../src/modules/smokeTest';
import { defaultSettings } from '../src/settings/settingsStore';
import { AppDriver } from './appDriver';
import { FakeXhr } from './fakeXhr';

(globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest = FakeXhr;
let replies: unknown[] = [];
let asked: { system: string; user: string; turns: number }[] = [];
const provider = { ...defaultSettings(), provider: 'ollama' as const, ollamaUrl: '', ollamaModel: 'finto' };
const server = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const m = JSON.parse(body).messages as { content: string }[];
    asked.push({ system: m[0].content, user: m[m.length - 1].content, turns: m.length });
    const next = replies.shift();
    res.end(`${JSON.stringify({ message: { content: typeof next === 'string' ? next : JSON.stringify(next) }, done: true, done_reason: 'stop' })}\n`);
  });
});
before(() => new Promise<void>((r) => server.listen(0, '127.0.0.1', () => { provider.ollamaUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`; r(); })));
after(() => { server.close(); });
const start = (...r: unknown[]) => { replies = r; asked = []; };

const app = (items: unknown[], more: object = {}) => ({ plan: 'p', possible: true, name: 'Prova', icon: 'flag', color: '#22c55e', data: [], sections: [{ title: 'Prova', items }], ...more });
const build = (items: unknown[], more: object = {}) => {
  const r = compileSpec(app(items, more), { language: 'it' });
  assert.ok(r.ok, r.ok ? '' : r.problem);
  return r;
};
const field = (key: string, kind: string, label = key) => ({ key, label, kind });

test('chi controlla sa cosa fanno i giochi e i pezzi pronti', async () => {
  assert.match(builtInto(app([{ type: 'arcade', kind: 'snake', hero: '🐍' }])).join(), /swipe turns the snake[^]*grows/);
  assert.match(builtInto(app([{ type: 'timer' }])).join(), /Round 2\/8/);
  assert.deepEqual(builtInto(app([{ type: 'text', text: 'ciao' }])), []);
  assert.deepEqual(builtInto(undefined), []);
  start({ checks: [{ n: 1, where: '', present: true }] });
  await missingPoints(['Il serpente cresce'], app([{ type: 'arcade', kind: 'snake' }]), { provider });
  assert.match(asked[0].user, /already gives them[^]*arcade snake:/);
});

test('le parole nel piano e i suoni dei pezzi pronti non sono difetti', () => {
  const keypad = app([{ type: 'keypad' }]);
  assert.deepEqual(missingFrom('calcolatrice', { ...keypad, plan: 'the keypad does not simulate anything' }), []);
  assert.deepEqual(missingFrom('gioco delle stelle con un suono', app([{ type: 'arcade', kind: 'catch' }])), []);
  assert.deepEqual(missingFrom('il microfono misura il rumore', app([{ type: 'every', do: [{ act: 'sensor', sensor: 'noise', key: 'n' }] }])), []);
});

test('la proposta conosce i giochi pronti e non promette il 3D', async () => {
  start({ asked: [{ words: 'serpente', needs: 'phone' }], name: 'S', points: ['a'], ideas: [] });
  await proposeApp('gioco del serpente', { provider });
  assert.match(asked[0].system, /snake game: a swipe turns the snake/);
  const solar = readProposal(JSON.stringify({ asked: [{ words: 'simulatore', needs: '3d_graphics' }], name: 'S', points: ['Pianeti che girano in 3D', 'Un elenco dei pianeti'], ideas: [] }));
  assert.deepEqual(solar?.points, ['Un elenco dei pianeti']);
});

test('aggiungere con i campi della riga: il tasto superfluo sparisce, quello incompleto riceve i campi', async () => {
  const gym = { type: 'collection', key: 'serie', title: 'Serie', add_text: 'Nuova', fields: [field('esercizio', 'text'), field('peso', 'number')] };
  const twin = build([{ type: 'button', text: 'Registra', do: [{ act: 'add', list: 'serie', values: { esercizio: '{esercizio}', peso: 'peso' } }] }, gym]);
  assert.ok(!JSON.stringify(twin.module.ui).includes('Registra'));
  const survey = build([{ type: 'button', text: 'Salva luogo', do: [{ act: 'photo', key: 'foto' }, { act: 'locate', key: 'posizione' }, { act: 'add', list: 'luoghi', values: { foto: 'foto', posizione: 'posizione', nota: 'nota' } }] },
    { type: 'collection', key: 'luoghi', title: 'Luoghi', add_text: 'Nuovo', fields: [field('nota', 'text', 'Nota'), field('foto', 'photo'), field('posizione', 'location')], sort_by: 'giorno' }]);
  const run = await AppDriver.open(survey.module);
  await run.set('Nota', 'Tetto rotto');
  await run.press('Salva luogo');
  assert.match(run.screen(), /• Tetto rotto/);
});

test('un tasto che parla di una riga va su ogni riga', async () => {
  const meds = build([{ type: 'button', text: 'Ricordamelo', do: [{ act: 'notify', title: '{nome}', text: 'Ore {ora}', after: '60' }] },
    { type: 'collection', key: 'farmaci', title: 'Farmaci', add_text: 'Nuovo', fields: [field('nome', 'text'), field('ora', 'text'), field('note', 'longtext')], start: [{ nome: 'Aspirina', ora: '8' }] }]);
  const run = await AppDriver.open(meds.module);
  assert.ok(!run.screen().includes('[Ricordamelo]'));
  await run.row('Aspirina', 'itemAction');
  assert.match(run.screen(), /Ricordamelo/);
});

test('sviste piccole che non valgono un’app rifatta', () => {
  assert.match(build([{ type: 'button', text: 'Lancia', do: [{ act: 'sound', sound: 'dice' }] }]).module.code, /"sound":\["click"\]/);
  assert.match(build([{ type: 'text', text: 'Voto', when: "1 == 1'}]}]}<tool_call|>".replace("'", '') }]).module.code, /"when":"1 == 1"/);
  const breath = build([{ type: 'timer', title: 't', phases: [{ name: 'Inspira', seconds: '4' }, { name: 'Espira', seconds: '4' }], rounds: 'rounds', do: [] }, { type: 'text', text: '{phase}', size: 'huge' }, { type: 'stat', label: 'Giri', value: 'timer.rounds_completed' }], { data: [{ key: 'phase', value: 'Inspira' }] });
  assert.match(breath.module.code, /"rounds":"5"/);
  assert.ok(!/"data":\[\{"key":"phase"/.test(breath.module.code.slice(breath.module.code.indexOf('const APP'))) && !JSON.stringify(breath.module.ui).includes('"Giri"'));
  const car = build([{ type: 'button', text: 'Mappa', do: [{ act: 'map', place: 'auto.posto' }] }, { type: 'collection', key: 'auto', title: 'Auto', add_text: '+', fields: [field('nota', 'text'), field('posto', 'location')] }]);
  assert.match(car.module.code, /last\(auto\.posto\)/);
  const water = build([{ type: 'collection', key: 'piante', title: 'Piante', add_text: '+', fields: [field('nome', 'text')] }, { type: 'text', text: '{count(piante)} piante' }], { data: [{ key: 'piante', value: '[]' }] });
  assert.deepEqual(water.doubts, []);
});

test('il commento sul risultato segue il risultato', async () => {
  const bmi = build([{ type: 'input', key: 'peso', label: 'Peso', kind: 'number' }, { type: 'input', key: 'altezza', label: 'Altezza', kind: 'number' }, { type: 'stat', label: 'IMC', value: 'if(altezza > 0, peso / (altezza ^ 2), 0)' }, { type: 'text', text: "{if(bmi < 18.5, 'Sottopeso', if(bmi < 25, 'Nella norma', 'Sovrappeso'))}" }], { data: [{ key: 'bmi', value: '0' }] });
  assert.deepEqual(bmi.doubts, []);
  const run = await AppDriver.open(bmi.module);
  await run.set('Peso', '70'); await run.set('Altezza', '1,75');
  assert.match(run.screen(), /Nella norma/);
});

test('un errore di nome che non si può indovinare torna ancora al modello', () => {
  const r = compileSpec(app([{ type: 'stat', label: 'Rata', value: 'importo / mesi' }]));
  assert.ok(!r.ok && /"importo", which does not exist/.test(r.problem));
});

const counter = (extra: unknown[] = []) => app([{ type: 'text', text: '{n}', size: 'huge' }, { type: 'button', text: 'Più', do: [{ act: 'set', key: 'n', to: 'n + 1' }] }, ...extra], { data: [{ key: 'n', value: '0' }] });
const no = { checks: [{ n: 1, where: '', present: false }] };

test('con un’app che funziona si migliora una volta sola, senza mai peggiorare', async () => {
  const seen: GenerationProgress[] = [];
  const opts = { provider, language: 'it', points: ['Un grafico'], onProgress: (p: GenerationProgress) => { seen.push(p); } };
  start(counter(), no, counter(), no, counter(), no);
  const same = await generateModule('conta', opts);
  assert.ok(same.ok && same.attempts === 1 && same.missing?.length === 1);
  assert.equal(asked.length, 4);
  assert.ok(seen.some((p) => p.attempt === 1 && !p.improving) && seen.filter((p) => p.attempt === 2).every((p) => p.improving));
  start(counter(), no, counter([{ type: 'text', text: '{boh}' }]));
  const broken = await generateModule('conta', opts);
  assert.ok(broken.ok && broken.attempts === 1 && !broken.data.code.includes('boh'));
  assert.equal(asked.length, 3);
});

test('un errore vero si corregge fino a tre volte, e non si chiama miglioramento', async () => {
  const seen: GenerationProgress[] = [];
  const bad = (name: string) => app([{ type: 'text', text: `{${name}}` }]);
  start(bad('uno'), bad('due'), counter());
  const r = await generateModule('conta', { provider, onProgress: (p) => { seen.push(p); } });
  assert.ok(r.ok && r.attempts === 3 && seen.every((p) => !p.improving));
});

test('una risposta chiusa a metà del piano riparte dalla richiesta', async () => {
  start({ plan: 'Fix: The button', possible: true }, counter());
  const r = await generateModule('conta', { provider });
  assert.ok(r.ok && r.attempts === 2);
  assert.equal(asked[1].turns, 2);
  assert.match(asked[1].user, /got cut off/);
});

test('un pezzo tolto perché sbagliato viene detto a chi usa l’app', async () => {
  const half = counter([{ type: 'stat', label: 'Media settimanale', value: 'boh / 7' }]);
  start(half, half);
  const r = await generateModule('conta', { provider });
  assert.ok(r.ok && r.missing?.[0] === 'Media settimanale', JSON.stringify(r).slice(0, 200));
  assert.ok((await smokeTestModule(r.data)).ok);
});

// ── Casi in cui le correzioni automatiche non devono fare danni ──
const phases = [{ name: 'Lavoro', seconds: '30' }];

test('il timer usa la durata scritta nei dati, e i suoi valori restano suoi', async () => {
  const long = build([{ type: 'timer', title: 't', phases: [{ name: 'Lavoro', seconds: 'seconds' }], rounds: '1', do: [] }], { data: [{ key: 'seconds', value: '30' }] });
  assert.match((await AppDriver.open(long.module)).screen(), /00:30/);
  const log = build([{ type: 'timer', title: 't', phases, rounds: '8', do: [] }, { type: 'button', text: 'Segna', do: [{ act: 'add', list: 'log', values: { giorno: 'today()', round: 'round' } }] }, { type: 'button', text: 'Annuncia', do: [{ act: 'say', text: 'Giro {round}' }] },
    { type: 'collection', key: 'log', title: 'Log', add_text: '+', fields: [field('giorno', 'date'), field('round', 'number', 'Giro')] }]);
  const run = await AppDriver.open(log.module);
  assert.match(run.screen(), /\[Annuncia\]/);
  await run.press('Segna');
  assert.match(run.screen(), /1/);
  assert.ok(!JSON.stringify(log.module.ui).includes('"bind":"round"'));
});

test('un tasto prende, l’altro salva: restano tutti e due e la foto si scatta una volta sola', () => {
  const album = build([{ type: 'button', text: 'Scatta', do: [{ act: 'photo', key: 'foto' }] }, { type: 'button', text: 'Salva', do: [{ act: 'add', list: 'album', values: { foto: 'foto' } }] }, { type: 'collection', key: 'album', title: 'Album', add_text: '+', fields: [field('foto', 'photo')] }]);
  const ui = JSON.stringify(album.module.ui);
  assert.ok(ui.includes('"Scatta"') && ui.includes('"Salva"'));
  assert.equal(album.module.code.slice(album.module.code.indexOf('const APP')).split('"act":"photo"').length - 1, 1);
});

test('si toglie solo ciò che il pezzo pronto mostra davvero, e nessuna scheda resta vuota', () => {
  const lap = compileSpec(app([{ type: 'stopwatch', title: 'c' }, { type: 'stat', label: 'Miglior giro', value: 'best_lap' }]));
  assert.ok(!lap.ok && /best_lap/.test(lap.problem));
  const kept = build([{ type: 'timer', title: 't', phases, rounds: '1', do: [] }, { type: 'collection', key: 'partite', title: 'Partite', add_text: '+', fields: [field('punti', 'number')] }, { type: 'stat', label: 'Sopra 5', value: 'count(partite, Punti > 5)' }]);
  assert.ok(JSON.stringify(kept.module.ui).includes('Sopra 5'));
  const pairs = compileSpec({ ...app([]), data: [{ key: 'moves', value: '0' }], sections: [{ title: 'Gioca', items: [{ type: 'memory_pairs', cards: '🐶🐱🦊🐻' }] }, { title: 'Statistiche', items: [{ type: 'text', text: 'Mosse: {moves}' }] }] });
  assert.ok(pairs.ok && pairs.doubts.length === 0 && !JSON.stringify(pairs.module.ui).includes('Statistiche'));
});

test('un dato a zero diventa il risultato solo se lo commenta soltanto', () => {
  const tip = build([{ type: 'input', key: 'conto', label: 'Conto', kind: 'number' }, { type: 'input', key: 'perc', label: 'Mancia %', kind: 'number' }, { type: 'stat', label: 'Mancia', value: 'conto * perc / 100' }, { type: 'text', text: "{if(persone > 1, 'A testa ' + round(conto / persone, 2), 'Da solo')}" }], { data: [{ key: 'persone', value: '0' }] });
  assert.match(tip.doubts.join(), /"persone" is shown/);
});

test('giri scritti a parole, date già fissate e confronti con null', () => {
  const rounds = (r: string, more: unknown[] = []) => build([{ type: 'timer', title: 't', phases, rounds: r, do: [] }, ...more]);
  assert.match(rounds('8 giri').module.code, /"rounds":"8"/);
  assert.match(rounds('rounds', [{ type: 'input', key: 'giri', label: 'Giri', kind: 'slider', min: 1, max: 10, value: '8' }]).module.code, /"rounds":"giri"/);
  assert.match(rounds('rounds').doubts.join(), /Timer rounds/);
  assert.deepEqual(build([{ type: 'text', text: '{daysleft(quando)} giorni' }], { data: [{ key: 'quando', value: '2099-01-01' }] }).doubts, []);
  assert.match(build([{ type: 'input', key: 'n', label: 'N', kind: 'text' }, { type: 'text', text: 'ok', when: 'n != null' }]).module.code, /n != ''/);
});

test('i suoni particolari, il gioco giusto e la stampa 3D', () => {
  assert.equal(missingFrom('timer per dormire con il suono della pioggia', app([{ type: 'timer' }])).length, 1);
  const shoot = withRightGame('spara agli alieni', app([{ type: 'arcade', kind: 'dodge', hero: '🐢', good: '🚀', bad: '👽' }]));
  assert.deepEqual((shoot.sections[0].items[0] as { kind: string; hero: string }).kind, 'shoot');
  assert.equal((shoot.sections[0].items[0] as { hero: string }).hero, '🚀');
  assert.ok(!builtInto(app([{ type: 'arcade', kind: 'flappy', tilt: true }])).join().includes('tilting'));
  assert.ok(!builtInto(app([{ type: 'tic_tac_toe', computer: false }])).join().includes('against'));
  const prints = readProposal(JSON.stringify({ asked: [{ words: 'anteprima del modello 3D', needs: '3d_graphics' }], name: 'S', points: ['Un elenco delle stampe 3D con le ore'], ideas: [] }));
  assert.equal(prints?.points.length, 1);
});

test('un’app a cui manca un pezzo non è finita: si insiste, e vince quella più completa', async () => {
  const wrong = (label: string, name: string) => ({ type: 'stat', label, value: `${name} / 7` });
  const seen: GenerationProgress[] = [];
  start(counter([wrong('Totale', 'boh'), wrong('Media', 'mah')]), counter([wrong('Media', 'mah')]), counter());
  const whole = await generateModule('conta', { provider, onProgress: (p) => { seen.push(p); } });
  assert.ok(whole.ok && whole.attempts === 3 && !whole.missing && seen.every((p) => !p.improving));
  start(counter([wrong('Totale', 'boh'), wrong('Media', 'mah')]), counter([wrong('Media', 'mah')]), 'non è json');
  const best = await generateModule('conta', { provider });
  assert.ok(best.ok && best.attempts === 2);
  assert.deepEqual(best.missing, ['Media']);
});

test('se migliorando il modello si arrende, resta l’app che funziona', async () => {
  start(counter(), no, { possible: false, plan: '', sections: [] });
  const r = await generateModule('conta', { provider, points: ['Un grafico'] });
  assert.ok(r.ok && r.attempts === 1 && r.missing?.length === 1);
  assert.equal(asked.length, 3);
});

test('anno e data del giorno si possono scrivere come verrebbe naturale', async () => {
  const run = await AppDriver.open(build([{ type: 'collection', key: 'spese', title: 'Spese', add_text: '+', fields: [field('importo', 'number'), field('data', 'date')], start: [{ importo: '10', data: 'today' }, { importo: '5', data: '2001-01-02' }] }, { type: 'stat', label: 'Anno', value: 'sum(spese.importo, year(spese.data) == year(date()))' }]).module);
  assert.match(run.screen(), /Anno[^\n]*10/);
});

test('un campo con il nome quasi giusto viene usato, non raddoppiato', async () => {
  const run = await AppDriver.open(build([{ type: 'input', key: 'peso_oggi', label: 'Peso', kind: 'number', unit: 'kg' }, { type: 'button', text: 'Salva peso', do: [{ act: 'add', list: 'pesi', values: { peso: 'peso', giorno: 'today()' } }] },
    { type: 'collection', key: 'pesi', title: 'Pesi', add_text: '+', fields: [field('peso', 'number', 'Peso'), field('giorno', 'date')] }]).module);
  await run.set('Peso', '72'); await run.press('Salva peso');
  assert.match(run.screen(), /72/);
});

test('estrarre o sommare su tutto l’elenco resta un tasto della pagina', async () => {
  const dishes = build([{ type: 'text', text: 'Stasera: {scelto}' }, { type: 'button', text: 'Scegli tu', do: [{ act: 'set', key: 'scelto', to: 'last(nome)' }] },
    { type: 'collection', key: 'piatti', title: 'Piatti', add_text: '+', fields: [field('nome', 'text')], start: [{ nome: 'Pasta' }, { nome: 'Pizza' }] }], { data: [{ key: 'scelto', value: '' }] });
  assert.match(dishes.module.code, /last\(piatti\.nome\)/);
  const run = await AppDriver.open(dishes.module);
  await run.press('Scegli tu');
  assert.match(run.screen(), /Stasera: Pizza/);
});

test('date scritte in altri modi, null e valori calcolati accanto a un timer', async () => {
  const run = await AppDriver.open(build([{ type: 'text', text: 'A{date(2027, 12, 25)} B{date(\'25/12/2027\')} C{days(\'2027-12-25T21:00\') - days(date(2027, 12, 25))}' }, { type: 'text', text: 'Vince {chi}', when: 'chi != null' },
    { type: 'timer', title: 't', phases, rounds: '1', do: [] }, { type: 'text', text: 'Mancano {remaining} pomodori' }, { type: 'button', text: 'Cancella', do: [{ act: 'set', key: 'chi', to: 'null' }] }, { type: 'button', text: 'Ada', do: [{ act: 'set', key: 'chi', to: "'Ada'" }] },
    { type: 'input', key: 'fatti', label: 'Fatti', kind: 'number', value: '2' }], { data: [{ key: 'chi', value: 'null' }, { key: 'remaining', value: '8 - fatti' }] }).module);
  assert.match(run.screen(), /A25\/12\/2027 B25\/12\/2027 C0/);
  assert.match(run.screen(), /Mancano 6 pomodori/);
  assert.ok(!run.screen().includes('Vince'));
  await run.press('Ada'); assert.match(run.screen(), /Vince Ada/);
  await run.press('Cancella'); assert.ok(!run.screen().includes('Vince'));
});

test('i messaggi personali restano, e nessun tasto porta a una scheda tolta', () => {
  const quiz = { type: 'quiz', questions: [{ q: '1+1', a: '2', wrong: ['3', '4'] }, { q: '2+2', a: '4', wrong: ['3', '5'] }] };
  const prize = build([quiz, { type: 'text', text: "{if(score >= 10, 'Hai vinto un gelato', 'Riprova')}" }], { data: [{ key: 'score', value: '0' }] });
  assert.match(prize.doubts.join(), /"score" is shown/);
  const pairs = build([{ type: 'memory_pairs', cards: '🐶🐱🦊🐻' }, { type: 'text', text: 'Trova tutte le coppie! Hai fatto {moves} mosse.' }], { data: [{ key: 'moves', value: '0' }] });
  assert.ok(JSON.stringify(pairs.module.ui).includes('"Trova tutte le coppie!"'));
  const tabs = compileSpec({ ...app([]), sections: [{ title: 'Gioca', items: [quiz, { type: 'button', text: 'Vedi punti', do: [{ act: 'goto', section: 'Punti' }] }] }, { title: 'Punti', items: [{ type: 'stat', label: 'Punti', value: 'score' }] }] });
  assert.ok(tabs.ok && !JSON.stringify(tabs.module.ui).includes('Vedi punti'));
  assert.ok(!compileSpec(app([{ type: 'timer', title: 't', phases, rounds: 'durata * 60 / 10', do: [] }])).ok);
});

test('spara e schiva sono giochi diversi, e i suoni comuni non fanno rifare l’app', () => {
  const kind = (request: string, k: string) => (withRightGame(request, app([{ type: 'arcade', kind: k, hero: '🚀', good: '👽', bad: '' }])).sections[0].items[0] as { kind: string }).kind;
  assert.equal(kind('spara agli alieni', 'dodge'), 'shoot');
  assert.equal(kind('spara agli alieni', 'tap'), 'tap');
  assert.equal(kind('schiva le palle di fuoco che il drago spara', 'dodge'), 'dodge');
  assert.deepEqual(missingFrom('timer pomodoro con un suono alla fine, che funzioni in background', app([{ type: 'timer' }])), []);
});

test('i pezzi tolti hanno un nome leggibile, e quelli sani non si confondono con loro', async () => {
  const spec = app([{ type: 'collection', key: 'spese', title: 'Spese', add_text: '+', fields: [field('importo', 'number')] }, { type: 'chart', label: 'Spese', of: 'spese', kind: 'bar', by: 'mese_boh', value: 'importo', how: 'sum' }, { type: 'text', text: '{if(boh == 1, 2, 3)}' }, { type: 'stat', label: 'Totale', value: 'sum(spese.importo)' }, { type: 'text', text: 'Ciao' }]);
  const r = compileSpec(spec, { salvage: true });
  assert.ok(r.ok);
  assert.deepEqual(r.dropped, [{ at: '0.1', name: 'Spese' }, { at: '0.2', name: undefined }]);
  assert.deepEqual(withoutPieces(spec, r.dropped ?? []).sections[0].items.map((i) => (i as { type: string }).type), ['collection', 'stat', 'text']);
});

test('prima di dire di no a tutta la richiesta si chiede un secondo parere', async () => {
  const no_ = { asked: [{ words: 'quanto costa la macchina', needs: 'live_internet_data' }], name: 'Auto', points: ['Non è possibile senza dati esterni'], ideas: [] };
  start(no_, { asked: [{ words: 'quanto costa la macchina', needs: 'phone' }], name: 'Auto', points: ['Scrivi le spese e vedi il costo al giorno'], ideas: [] });
  assert.equal((await proposeApp('quanto costa la macchina', { provider }))?.points.length, 1);
  assert.match(asked[1].user, /Think again/);
  start(no_, no_);
  const refused = await proposeApp('che tempo fa', { provider });
  assert.ok(refused && refused.points.length === 0 && refused.cannot.length === 1);
});
