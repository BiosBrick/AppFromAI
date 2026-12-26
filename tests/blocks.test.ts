import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compileSpec, specOf } from '../src/blocks/compile';
import { expressions } from '../src/blocks/expression';
import { SPEC_EXAMPLES } from '../src/blocks/examples';
import { ARCADE_KINDS } from '../src/blocks/arcade';
import { noteFrequency, renderWav, SOUND_NAMES, tonesFor } from '../src/capabilities/soundSynth';
import { checkGame } from '../src/modules/gameCheck';
import { smokeTestModule } from '../src/modules/smokeTest';
import { validateGeneratedModule } from '../src/modules/moduleValidator';
import { hintsFor, missingFrom, withRealSensors, withRightGame } from '../src/blocks/intent';
import { closestRecipes, RECIPES } from '../src/blocks/recipes';
import { AppDriver } from './appDriver';

const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };
const build = (items: unknown[], extra: object = {}) => {
  const c = compileSpec({ name: 'Prova', color: '#22c55e', icon: 'star', data: [], sections: [{ title: 'Uno', items }], ...extra }, { language: 'it' });
  if (!c.ok) throw new Error(c.problem);
  const v = validateGeneratedModule(JSON.parse(JSON.stringify(c.module)));
  if (!v.ok) throw new Error(v.error);
  return v.module;
};
const problemOf = (items: unknown[], extra: object = {}) => {
  const c = compileSpec({ name: 'Prova', color: '#22c55e', sections: [{ title: 'Uno', items }], ...extra });
  assert.equal(c.ok, false);
  return c.ok ? '' : c.problem;
};
const has = (app: AppDriver, ...lines: string[]) => lines.forEach((l) => assert.ok(app.screen().includes(l), `manca "${l}" in:\n${app.screen()}`));
const lacks = (app: AppDriver, ...lines: string[]) => lines.forEach((l) => assert.ok(!app.screen().includes(l), `non doveva esserci "${l}" in:\n${app.screen()}`));

test('formule: conti, testi, confronti, date e raccolte', () => {
  const { calc } = expressions();
  const env = { anni: 20, a: '2,5', b: 4, nome: 'Ada', spese: [{ importo: 10, tipo: 'casa', done: true }, { importo: 5, tipo: 'auto' }, { importo: 2.5, tipo: 'casa' }] };
  const cases: [string, unknown][] = [
    ['a * b + 1', 11], ['2 + 3 * 4 ^ 2 / 8', 8], ['-(a - 1)', -1.5], ['-2 ^ 2', -4], ['10 % 4', 2], ['round(10 / 3, 2)', 3.33], ["'Ciao ' + nome", 'Ciao Ada'], ["nome == 'ada'", true],
    ["if(b > 3 and not (a > 3), 'sì', 'no')", 'sì'], ['b >= 4 ? 1 : 2', 1], ['sum(spese.importo)', 17.5], ["sum(spese.importo, tipo == 'casa')", 12.5], ['count(spese)', 3], ['count(spese, done)', 1], ['count(spese.done)', 1],
    ['avg(spese.importo)', 17.5 / 3], ['max(spese.importo)', 10], ['max(a, b)', 4], ['last(spese.importo)', 2.5], ["list(spese.tipo, importo < 6)", 'auto, casa'], ['sum(spese.importo * 2)', 35], ['spese.length', 3],
    ["days('2024-02-28', '2024-03-01')", 2], ["adddays('2024-12-31', 1)", '2025-01-01'], ['days(today())', 0], ['clock(3725)', '1:02:05'], ['state.b + 1', 5], ['length(password(12, true))', 12], ['sum(vuota.x)', 0], ['round(installment(100000, 3, 240), 2)', 554.6], ['round(installment(100000, 0.03, 240), 2)', 554.6], ['round(installment(100000, 3, anni) * 12, 2)', 554.6], ['7 - days(adddays(today(), -2))', 9], ["contains(nome, 'DA')", true], ["'l''età'", "l'età"], ["if(b > 1, 'C'è l'acqua', 'no'", 'C\'è l\'acqua'], ["'a' + 'b' == 'ab' and true", true],
  ];
  for (const [source, expected] of cases) assert.deepEqual(calc(source, env), expected, source);
  for (const bad of ['2 +', 'foo(1)', "'aperto", '1 2']) assert.throws(() => expressions().parse(bad), bad);
});

test('gli esempi delle istruzioni diventano app che funzionano', async () => {
  for (const [request, spec] of SPEC_EXAMPLES) {
    const c = compileSpec(spec, { language: 'en' });
    assert.ok(c.ok, `${request}: ${c.ok ? '' : c.problem}`);
    assert.deepEqual(c.doubts, [], request);
    const smoke = await smokeTestModule(c.module);
    assert.ok(smoke.ok, request);
    assert.deepEqual(smoke.warnings, []);
  }
});

test('suoni: si sentono, si ripetono e si fermano', async () => {
  for (const s of [...SOUND_NAMES, 'C4', 'Do4 Mi4 Sol4:2 -', 'F#5']) {
    const wav = renderWav(tonesFor(s));
    const samples = new Int16Array(wav.buffer, 44);
    assert.ok(samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0) > 8000, `${s} è troppo debole`);
    assert.equal(String.fromCharCode(...wav.slice(0, 4)), 'RIFF');
  }
  assert.equal(noteFrequency('A4'), 440);
  const app = await AppDriver.open(build([
    { type: 'button', text: 'Suona', do: [{ act: 'sound', sound: 'bell' }] }, { type: 'button', text: 'Pioggia', do: [{ act: 'sound', sound: 'rain', loop: true }] },
    { type: 'button', text: 'Stop', do: [{ act: 'stop_sound' }] }, { type: 'button', text: 'Parla', do: [{ act: 'say', text: 'ciao' }] },
  ]));
  for (const b of ['Suona', 'Pioggia', 'Stop', 'Parla']) await app.press(b);
  assert.deepEqual(app.calls, ['sound.play(bell, {"loop":false})', 'sound.play(rain, {"loop":true})', 'sound.stop()', 'tts.stop()', 'tts.speak(ciao, {"language":"it-IT"})']);
});

test('campi e risultati si aggiornano mentre si scrive e restano salvati', async () => {
  const module = build([
    { type: 'input', key: 'peso', label: 'Peso', kind: 'number', unit: 'kg', value: '70' }, { type: 'input', key: 'altezza', label: 'Altezza', kind: 'slider', min: 120, max: 210, step: 1, value: '175', unit: 'cm' },
    { type: 'stat', label: 'IMC', value: 'round(peso / (altezza / 100) ^ 2, 1)' }, { type: 'text', text: "Sei {if(peso / (altezza / 100) ^ 2 < 25, 'nella norma', 'sopra')}" },
    { type: 'input', key: 'nascita', label: 'Nascita', kind: 'date' }, { type: 'text', text: 'Mancano {days(nascita)} giorni', when: "nascita != ''" },
  ]);
  const app = await AppDriver.open(module);
  has(app, 'IMC: 22,9', 'Sei nella norma');
  lacks(app, 'Mancano');
  await app.set('Peso (kg)', '90,5');
  has(app, 'IMC: 29,6', 'Sei sopra');
  await app.set('GG/MM/AAAA', day(10));
  has(app, 'Mancano 10 giorni');
  const again = await AppDriver.open(module, app.store);
  has(again, 'IMC: 29,6', 'Mancano 10 giorni');
});

test('pulsanti: contatori, condizioni, telefono e permessi negati', async () => {
  const items = [
    { type: 'text', text: '{n}', size: 'huge' }, { type: 'button', text: '+1', do: [{ act: 'set', key: 'n', to: 'n + 1' }, { act: 'vibrate', when: 'n == 2' }] },
    { type: 'button', text: 'Azzera', when: 'n > 0', do: [{ act: 'set', key: 'n', to: '0' }] },
    { type: 'button', text: 'Foto', do: [{ act: 'photo', key: 'scatto' }] }, { type: 'image', key: 'scatto' },
    { type: 'button', text: 'Codice', do: [{ act: 'scan', key: 'codice' }, { act: 'copy', text: '{codice}' }] }, { type: 'text', text: 'Letto {codice}' },
    { type: 'button', text: 'Dove', do: [{ act: 'locate', key: 'pos' }, { act: 'open', url: 'https://www.google.com/maps?q={pos}' }] },
    { type: 'button', text: 'Forza', do: [{ act: 'sensor', sensor: 'motion', key: 'g' }] }, { type: 'text', text: 'G {g}' },
    { type: 'button', text: 'Avvisami', do: [{ act: 'notify', title: 'Ehi', text: 'Pronto', after: '5 * 60' }] },
    { type: 'button', text: 'Luce', do: [{ act: 'set', key: 'luce', to: 'not luce' }, { act: 'torch', on: 'luce' }] },
    { type: 'button', text: 'Registra', do: [{ act: 'record', key: 'voce', on: 'true' }] }, { type: 'button', text: 'Ferma', do: [{ act: 'record', key: 'voce', on: 'false' }, { act: 'play', key: 'voce' }] },
  ];
  const module = build(items);
  const app = await AppDriver.open(module);
  lacks(app, '[Azzera]', 'foto');
  await app.press('+1'); await app.press('+1');
  has(app, '2', '[Azzera]');
  for (const b of ['Foto', 'Codice', 'Dove', 'Forza', 'Avvisami', 'Luce', 'Luce', 'Registra', 'Ferma']) await app.press(b);
  has(app, 'foto file:///salvata.jpg', 'Letto 8001234567890', 'G 5');
  for (const c of ['haptics.notification(success)', 'clipboard.set(8001234567890)', 'linking.openUrl(https://www.google.com/maps?q=41.90000,%2012.50000)', 'notifications.schedule(Ehi, Pronto, 300)', 'torch.setEnabled(true)', 'torch.setEnabled(false)', 'audioPlayer.play(file:///salvata.jpg)']) assert.ok(app.calls.includes(c), `${c}\n${app.calls.join('\n')}`);
  for (const p of ['camera', 'qrScanner', 'location', 'linking', 'sensors', 'notifications', 'torch', 'audioRecorder']) assert.ok(module.manifest.permissions.includes(p as never), p);
  const denied = await AppDriver.open(module, {}, { 'camera.takePhoto': new Error('Capability non disponibile: camera') });
  await denied.press('Foto');
  has(denied, 'Capability non disponibile');
});

test('raccolta: aggiunge, controlla, apre, modifica, cerca, filtra, elimina e ricorda', async () => {
  const module = build([
    { type: 'collection', key: 'libri', title: 'Libri', add_text: 'Aggiungi libro', checkable: false, sort_by: 'voto', descending: true, fields: [
      { key: 'titolo', label: 'Titolo', kind: 'text' }, { key: 'genere', label: 'Genere', kind: 'choice', options: ['Giallo', 'Saggio'] }, { key: 'pagine', label: 'Pagine', kind: 'number' },
      { key: 'voto', label: 'Voto', kind: 'rating' }, { key: 'giorno', label: 'Letto il', kind: 'date' }, { key: 'nota', label: 'Nota', kind: 'longtext' }, { key: 'copertina', label: 'Copertina', kind: 'photo' }, { key: 'ore', label: 'Ore', kind: 'formula', formula: 'pagine / 40' }],
      buttons: [{ text: 'Consiglia', do: [{ act: 'share', text: 'Leggi {titolo}, {pagine} pagine' }] }] },
    { type: 'stat', label: 'Pagine', value: 'sum(libri.pagine)' }, { type: 'chart', label: 'Generi', of: 'libri', kind: 'donut', by: 'genere', value: '1', how: 'count' },
  ]);
  const app = await AppDriver.open(module);
  await app.press('Aggiungi libro');
  await app.press('Salva');
  has(app, 'Compila: Titolo');
  await app.set('Titolo', 'Dune'); await app.set('Pagine', 'tante'); await app.press('Salva');
  has(app, 'Numero non valido: Pagine');
  await app.set('Pagine', '400'); await app.set('GG/MM/AAAA', '31/02/2025'); await app.press('Salva');
  has(app, 'Data non valida');
  await app.set('GG/MM/AAAA', '3/2/2025'); await app.set('Nota', 'Bello'); await app.press('Scatta foto'); await app.press('Salva');
  has(app, '• Dune | Giallo · ', '03/02/2025', '| 10', 'Pagine: 400');
  await app.press('Aggiungi libro');
  await app.set('Titolo', 'Sapiens'); await app.set('Pagine', '100'); await app.set('Genere', 'Saggio'); await app.set('Voto', 5); await app.press('Salva');
  assert.ok(app.screen().indexOf('Sapiens') < app.screen().indexOf('Dune'), 'ordine per voto');
  has(app, 'Pagine: 500', '{"label":"Saggio","value":1}');
  await app.set('Cerca…', 'dun'); lacks(app, 'Sapiens'); await app.set('Cerca…', '');
  await app.set('', 'Saggio'); lacks(app, 'Dune'); await app.set('', 'Tutti');
  await app.row('Dune');
  has(app, 'Bello', 'foto file:///salvata.jpg');
  await app.press('Consiglia');
  assert.ok(app.calls.includes('share.text(Leggi Dune, 400 pagine)'));
  await app.press('Modifica'); has(app, '03/02/2025'); await app.set('Pagine', '420'); await app.press('Salva'); await app.press('Indietro');
  has(app, 'Pagine: 520');
  const again = await AppDriver.open(module, app.store);
  has(again, 'Sapiens', 'Pagine: 520');
  await again.row('Dune'); await again.press('Elimina'); has(again, 'Tocca ancora'); await again.press('Elimina');
  lacks(again, 'Dune'); has(again, 'Pagine: 100');
});

test('elenco rapido con spunte, effetti add e clear, più sezioni', async () => {
  const app = await AppDriver.open(build([], { sections: [
    { title: 'Spesa', items: [{ type: 'collection', key: 'cose', title: 'Spesa', add_text: 'Aggiungi', checkable: true, fields: [{ key: 'nome', label: 'Cosa', kind: 'text' }], start: [{ nome: 'Pane' }] }, { type: 'text', text: 'Mancano {count(cose, not done)}' }] },
    { title: 'Altro', items: [{ type: 'button', text: 'Latte', do: [{ act: 'add', list: 'cose', values: { nome: "'Latte'" } }, { act: 'goto', section: 'Spesa' }] }, { type: 'button', text: 'Svuota', do: [{ act: 'clear', list: 'cose' }] }] },
  ] }));
  has(app, '• Pane', 'Mancano 1'); lacks(app, '[Latte]');
  await app.set('Cosa', 'Uova'); await app.press('Salva'); has(app, 'Mancano 2', '‹Cosa› \n'.trim());
  await app.row('Pane', 'toggleAction'); has(app, '• ✓ Pane', 'Mancano 1');
  await app.row('Pane', 'deleteAction'); lacks(app, 'Pane');
  await app.set('', 'Altro'); await app.press('Latte'); has(app, '• Latte');
  await app.set('', 'Altro'); await app.press('Svuota'); await app.set('', 'Spesa'); lacks(app, 'Uova');
});

test('timer: fasi, giri, pausa, durate pronte e avviso finale', async () => {
  const app = await AppDriver.open(build([{ type: 'input', key: 'lavoro', label: 'Lavoro', kind: 'number', value: '30' }, { type: 'timer', title: 'HIIT', phases: [{ name: 'Lavoro!', seconds: 'lavoro' }, { name: 'Pausa', seconds: '10' }], rounds: '2', do: [{ act: 'say', text: 'finito' }] }]));
  await app.press('Avvia'); await app.wait(5); has(app, '00:25', 'Lavoro!', '1/2');
  await app.press('Pausa'); await app.wait(60); has(app, '00:25'); await app.press('Riprendi');
  await app.wait(26); has(app, 'Pausa', '00:09'); await app.wait(10); has(app, 'Lavoro!', '2/2'); await app.wait(41);
  has(app, 'Finito!'); assert.equal(app.calls.filter((c) => c === 'tts.speak(finito, {"language":"it-IT"})').length, 1);
  const pasta = await AppDriver.open(build([{ type: 'timer', title: 'Pasta', presets: [{ label: 'Spaghetti', seconds: 540 }, { label: 'Penne', seconds: 660 }], do: [{ act: 'vibrate' }] }]));
  await pasta.set('', 'Penne'); has(pasta, '11:00'); await pasta.press('Avvia'); await pasta.wait(661);
  has(pasta, 'Finito!'); assert.ok(pasta.calls.some((c) => c.startsWith('sound.play(alarm')));
  const watch = await AppDriver.open(build([{ type: 'stopwatch' }]));
  await watch.press('Avvia'); await watch.wait(3); await watch.press('Giro'); has(watch, '• Giro 1', '00:03,'); await watch.press('Azzera'); has(watch, '00:00,0');
});

test('every: ripete gli effetti finché la condizione è vera', async () => {
  const app = await AppDriver.open(build([{ type: 'text', text: 'Luce {luce}' }, { type: 'button', text: 'Via', do: [{ act: 'set', key: 'on', to: 'not on' }] }, { type: 'every', seconds: 2, while: 'on', do: [{ act: 'set', key: 'luce', to: "if(luce == 'verde', 'rosso', 'verde')" }] }], { data: [{ key: 'luce', value: 'rosso' }, { key: 'on', value: 'false' }] }));
  await app.wait(5); has(app, 'Luce rosso'); await app.press('Via'); await app.wait(2); has(app, 'Luce verde'); await app.wait(2); has(app, 'Luce rosso'); await app.press('Via'); await app.wait(9); has(app, 'Luce rosso');
});

test('quiz: risposte, punteggio, record e schede dell’utente', async () => {
  const questions = Array.from({ length: 12 }, (_, i) => ({ q: `D${i}`, a: `giusta${i}`, wrong: [`x${i}`, `y${i}`, `z${i}`] }));
  const app = await AppDriver.open(build([{ type: 'quiz', questions, count: 5 }]));
  await app.press('Avvia');
  for (let i = 0; i < 5; i++) {
    const n = app.screen().match(/D(\d+)/)?.[1];
    lacks(app, '[Avanti]');
    await app.press(i === 0 ? `x${n}` : `giusta${n}`);
    has(app, i === 0 ? `No, era: giusta${n}` : 'Giusto!', `✅ giusta${n}`);
    await app.press('Avanti');
  }
  has(app, '4 / 5', 'Record: 4', '[Gioca ancora]');
  const cards = await AppDriver.open(build([{ type: 'collection', key: 'parole', title: 'Parole', add_text: '+', checkable: false, fields: [{ key: 'it', label: 'Italiano', kind: 'text' }, { key: 'en', label: 'Inglese', kind: 'text' }], start: [] }, { type: 'quiz', from: 'parole', ask: 'it', answer: 'en' }]));
  await cards.press('Avvia'); has(cards, 'Aggiungi prima');
  for (const [a, b] of [['cane', 'dog'], ['gatto', 'cat']]) { await cards.set('Italiano', a); await cards.set('Inglese', b); await cards.press('Salva'); }
  await cards.press('Avvia'); has(cards, '[dog]', '[cat]');
});

test('impiccato, tris, forza 4, memory e calcolatrice', async () => {
  const words = ['perché', 'gatto', 'mela', 'treno', 'sole'].map((word) => ({ word, hint: 'indizio' }));
  const hang = await AppDriver.open(build([{ type: 'hangman', words }]));
  const word = String(hang.state._g0_word).toUpperCase().normalize('NFD').replace(/[^A-Z]/g, '');
  for (const l of new Set(word)) await hang.press(l);
  has(hang, 'Hai vinto');
  await hang.press('Nuova partita');
  const next = String(hang.state._g0_word).toUpperCase();
  for (const l of 'BCDFGHQZWXYJK'.split('').filter((x) => !next.includes(x)).slice(0, 7)) await hang.press(l);
  has(hang, 'Hai perso');
  const two = await AppDriver.open(build([{ type: 'tic_tac_toe', computer: false }]));
  for (const i of [0, 3, 1, 4, 2]) await two.run('pick0', { i });
  has(two, 'Vince ❌', '❌ 1');
  await two.run('pick0', { i: 8 }); assert.equal(two.state._g0_c8, ' ');
  await two.press('Nuova partita'); has(two, 'Tocca a ❌');
  for (let game = 0; game < 20; game++) {
    const ai = await AppDriver.open(build([{ type: 'board', game: game % 2 ? 'connect4' : 'tictactoe', computer: true }]));
    for (let k = 0; k < 600 && !ai.state._g0_over; k++) await ai.run('pick0', { i: Math.floor(Math.random() * (game % 2 ? 42 : 9)) });
    assert.ok(ai.state._g0_over);
  }
  const four = await AppDriver.open(build([{ type: 'board', game: 'connect4', computer: false }]));
  for (const i of [0, 1, 0, 1, 0, 1, 0]) await four.run('pick0', { i });
  has(four, 'Vince 🔴'); assert.equal(four.state._g0_c35, '🔴');
  const mem = await AppDriver.open(build([{ type: 'memory_pairs', cards: '🍎🚗🐶🌟⚽🎵' }]));
  const cards = mem.state._g0_cards as string[];
  for (const c of new Set(cards)) for (const i of [cards.indexOf(c), cards.lastIndexOf(c)]) await mem.run('pick0', { i });
  has(mem, 'Hai vinto', 'Record: 6');
  const calc = await AppDriver.open(build([{ type: 'keypad' }]));
  const sums: [string, string][] = [['7 × 8 =', '56'], ['C 0 , 1 + 0 , 2 =', '0,3'], ['C 5 0 + 1 0 % =', '50,1'], ['C 5 ÷ 0 =', 'impossibile'], ['C ( ) 2 + 3 ( ) × 4 =', '20'], ['+ 1 =', '21'], ['9 − − 4 =', '5'], ['C 1 2 ⌫ =', '1']];
  for (const [keys, result] of sums) { for (const k of keys.split(/ (?!\))/)) await calc.press(k); has(calc, result); }
});

test('giochi d’azione: ogni tipo gira, si gioca e finisce', () => {
  for (const kind of ARCADE_KINDS) {
    const m = build([{ type: 'arcade', kind, hero: '🚀', good: '⭐❤️', bad: '🪨' }]);
    const res = checkGame(m.code);
    assert.ok(res.ok && res.warnings.length === 0, `${kind}: ${JSON.stringify(res)}`);
    assert.ok(specOf(m.code));
  }
});

test('il compositore spiega gli errori della scheda', () => {
  assert.ok(build([{ type: 'drawing_board' }]).code.includes('"kind":"draw"'));
  const half = { name: 'Respiro', sections: [{ title: 'a', items: [{ type: 'timer', title: 't', phases: [{ name: 'Inspira', seconds: '4' }], rounds: '3', do: [{ act: 'vibrate' }] }, { type: 'text', text: '{boh}' }, { type: 'button', text: 'Avvia tutto', do: [{ act: 'set', key: 'attivo', to: 'true' }] }, { type: 'text', text: 'Ora: {timer.current_phase}' }] }] };
  assert.equal(compileSpec(half).ok, false);
  const kept = compileSpec(half, { salvage: true });
  assert.ok(kept.ok && !JSON.stringify(kept.module.ui).includes('Avvia tutto') && kept.module.code.includes('current_phase'));
  assert.equal(compileSpec({ name: 'x', sections: [{ title: 'a', items: [{ type: 'text', text: '{boh}' }] }] }, { salvage: true }).ok, false);
  assert.match(problemOf([{ type: 'text', text: 'Tot {totale}' }]), /"totale", which does not exist/);
  assert.match(problemOf([{ type: 'input', key: 'c', label: 'C', kind: 'choice', options: ['Rosso', 'Blu'] }, { type: 'text', text: "{if(c == 'verde', 1, 2)}" }]), /options are: Rosso, Blu/);
  assert.match(problemOf([{ type: 'button', text: 'A', do: [{ act: 'sound', sound: 'trombone' }] }]), /sound "trombone" does not exist/);
  assert.match(problemOf([{ type: 'button', text: 'A', do: [] }]), /does nothing/);
  assert.match(problemOf([{ type: 'text', text: '{somma(1,2)}' }]), /unknown function somma/);
  assert.match(problemOf([{ type: 'chart', label: 'G', of: 'x', kind: 'bar', by: 'a', value: 'b', how: 'sum' }]), /needs "of"/);
});

test('il compositore rimedia da solo alle sviste senza ambiguità', async () => {
  const bill = await AppDriver.open(build([], { data: [{ key: 'conto', value: '0' }, { key: 'quota', value: '0' }], sections: [
    { title: 'Dati', items: [{ type: 'input', key: 'conto', label: 'Conto (€)', kind: 'number', unit: '€' }, { type: 'input', key: 'persone', label: 'Persone', kind: 'number', value: '4' }] },
    { title: 'Azioni', items: [{ type: 'button', text: 'Calcola', do: [{ act: 'set', key: 'quota', to: '{conto / persone}' }] }, { type: 'button', text: 'Azzera', do: [{ act: 'set', key: 'conto', to: '' }] }] },
    { title: 'Risultato', items: [{ type: 'text', text: 'A testa {quota} €' }] }] }));
  await bill.set('Conto (€)', '50'); has(bill, 'A testa 12,5 €', '[Calcola]'); await bill.press('Azzera'); has(bill, 'A testa 0 €');
  const fields = [{ key: 'nome', label: 'Nome', kind: 'text' }, { key: 'presa', label: 'Presa', kind: 'yesno' }];
  const meds = await AppDriver.open(build([
    { type: 'collection', key: 'med', title: 'Tutte', add_text: '+', fields, checkable: false, start: [{ nome: 'Aspirina', presa: 'false' }] },
    { type: 'collection', key: 'dafare', title: 'Da prendere', add_text: '+', fields, checkable: false, only_if: "presa == 'no'" }, { type: 'text', text: 'Mancano {count(med, presa == "no")} di {count(dafare)}' }]));
  has(meds, '• Aspirina | Presa: No', 'Mancano 1 di 1');
  const word = await AppDriver.open(build([{ type: 'text', text: 'Stato {stato}' }, { type: 'button', text: 'Vai', do: [{ act: 'set', key: 'stato', to: 'in corsa' }] }]));
  await word.press('Vai'); has(word, 'Stato in corsa');
  const still = compileSpec({ name: 'x', data: [{ key: 'luce', value: 'rosso' }], sections: [{ title: 'a', items: [{ type: 'text', text: "{if(luce == 'rosso', '🔴', '🟢')} {pick(1, 2)}" }] }] });
  assert.ok(still.ok && /nothing ever changes it/.test(still.doubts.join()) && /at every touch/.test(still.doubts.join()));
});

test('la richiesta indica i pezzi che servono e chi li ignora viene corretto', () => {
  assert.match(hintsFor('torcia con SOS'), /"torch" effect/);
  assert.match(hintsFor('forza quattro contro il telefono'), /connect_four/);
  assert.equal(hintsFor('spese di viaggio per categoria'), '');
  assert.equal(missingFrom('voglio una app che emetta un suono', { a: [{ act: 'vibrate' }] }).length, 1);
  assert.deepEqual(missingFrom('voglio una app che emetta un suono', { a: [{ act: 'sound' }] }), []);
});

test('la prova generale trova tasti irraggiungibili o inutili', async () => {
  const warn = async (items: unknown[], data: unknown[] = []) => { const r = await smokeTestModule(build(items, { data })); return r.ok ? r.warnings.join() : r.error; };
  const n = [{ key: 'n', value: '0' }];
  assert.match(await warn([{ type: 'text', text: '{n}' }, { type: 'button', text: 'Batti', when: 'n > 0', do: [{ act: 'set', key: 'n', to: 'n + 1' }] }], n), /"Batti" never appears/);
  assert.match(await warn([{ type: 'text', text: '{n}' }, { type: 'button', text: 'Fermo', do: [{ act: 'set', key: 'n', to: 'n * 1' }] }], n), /"Fermo" was pressed/);
  assert.equal(await warn([{ type: 'text', text: '{n}' }, { type: 'button', text: '+1', do: [{ act: 'set', key: 'n', to: 'n + 1' }] }, { type: 'button', text: 'Azzera', when: 'n > 0', do: [{ act: 'set', key: 'n', to: '0' }] }], n), '');
});

test('correzioni automatiche: segreto stabile, suono che si ferma, tempo fra due tocchi', () => {
  const guess = build([{ type: 'text', text: '{msg}' }, { type: 'input', key: 'prova', label: 'Prova', kind: 'number' }, { type: 'button', text: 'Verifica', do: [{ act: 'set', key: 'msg', to: "if(prova == segreto, 'Bravo', 'No')" }, { act: 'set', key: 'prova', to: "''" }, { act: 'set', key: 'segreto', to: 'random(1, 100)' }] }], { data: [{ key: 'segreto', value: '' }, { key: 'msg', value: '' }] });
  assert.match(guess.code, /prova == segreto[^}]*"random|"when":"prova == segreto"/);
  assert.match(guess.code, /"onOpen":\[\{[^\]]*segreto == ''/);
  const loop = build([{ type: 'text', text: '{on}' }, { type: 'button', text: 'Mare', do: [{ act: 'sound', sound: 'ocean', loop: true }, { act: 'set', key: 'on', to: "'mare'" }] }, { type: 'button', text: 'Stop', do: [{ act: 'set', key: 'on', to: "''" }] }], { data: [{ key: 'on', value: '' }] });
  assert.ok(loop.code.includes('stop_sound'));
});

test('punti inventati a caso in un segnapunti vengono corretti', () => {
  const spec = { a: [{ act: 'set', key: 'p1', to: 'p1 + random(1, 5)' }] };
  assert.equal(missingFrom('segnapunti di briscola', spec).length, 1);
  assert.equal(missingFrom('punteggio di una gara di dadi', spec).length, 0);
});

test('gioco sbagliato e tasto fuori posto si sistemano da soli', async () => {
  const fixed = withRightGame('forza quattro contro il telefono', { sections: [{ title: 'a', items: [{ type: 'tic_tac_toe', computer: true }] }] });
  assert.equal(fixed.sections[0].items[0].type, 'connect_four');
  const app = await AppDriver.open(build([{ type: 'collection', key: 'piante', title: 'Piante', add_text: 'Aggiungi', fields: [{ key: 'nome', label: 'Nome', kind: 'text' }, { key: 'ultima', label: 'Ultima', kind: 'date' }], start: [{ nome: 'Ficus', ultima: '' }] }, { type: 'button', text: 'Annaffiata oggi', do: [{ act: 'set', key: 'ultima', to: 'today()' }] }]));
  assert.ok(!app.screen().includes('[Annaffiata oggi]'));
  await app.row('Ficus', 'itemAction');
  assert.ok(app.screen().includes('Annaffiata oggi'));
});

test('ogni ricetta è un\'app che funziona: nessun problema, dubbio o tasto inutile', async () => {
  const bad: string[] = [];
  for (const r of RECIPES) {
    const c = compileSpec(r.spec, { language: 'it' });
    if (!c.ok) { bad.push(`${r.request}: ${c.problem}`); continue; }
    if (c.doubts.length) bad.push(`${r.request}: ${c.doubts.join(' | ')}`);
    const smoke = await smokeTestModule(c.module);
    if (!smoke.ok || smoke.warnings.length) bad.push(`${r.request}: ${smoke.ok ? smoke.warnings.join(' | ') : smoke.error}`);
  }
  assert.deepEqual(bad, []);
});

test('le ricette vicine si trovano dalle parole della richiesta', () => {
  assert.match(JSON.stringify(closestRecipes('una livella per appendere i quadri')[0].spec), /tilt/);
  assert.match(JSON.stringify(closestRecipes('metronomo per chitarra')[0].spec), /tick/);
  assert.equal(closestRecipes('xyz').length, 0);
});

test('sviste comuni: posizione nell\'aggiunta, campo con il nome dell\'elenco, valore trattato come riga', async () => {
  const app = await AppDriver.open(build([
    { type: 'collection', key: 'posti', title: 'Posti', add_text: 'Aggiungi', fields: [{ key: 'nome', label: 'Nome', kind: 'text' }, { key: 'dove', label: 'Dove', kind: 'location' }, { key: 'giorno', label: 'Giorno', kind: 'date' }] },
    { type: 'button', text: 'Salva qui', do: [{ act: 'add', list: 'posti', values: { nome: "'Auto'", dove: 'locate', giorno: 'today()' } }, { act: 'set', key: 'scelto', to: 'last(posti.nome)' }] },
    { type: 'text', text: 'Mese: {count(posti, month(posti.giorno) == month(today()))} Scelto: {scelto.nome}' },
    { type: 'text', text: 'Dove: {last(posti.dove)}' },
  ], { data: [{ key: 'scelto', value: '' }] }));
  await app.press('Salva qui');
  has(app, 'Mese: 1 Scelto: Auto', 'Dove: 4');
});

test('un campo audio si registra dal modulo e si riascolta dalla riga', async () => {
  const app = await AppDriver.open(build([{ type: 'collection', key: 'idee', title: 'Idee', add_text: 'Nuova idea', fields: [{ key: 'titolo', label: 'Titolo', kind: 'text' }, { key: 'voce', label: 'Voce', kind: 'audio' }] }]));
  await app.press('Nuova idea');
  await app.set('Titolo', 'Ritornello');
  await app.press('🎙️ Voce'); await app.press('⏹️ Voce');
  await app.press('Salva');
  await app.row('Ritornello', 'itemAction');
  await app.press('▶️ Voce');
  assert.match(app.calls.join(), /audioPlayer.play/);
});

test('i nomi persi nelle etichette tornano al loro posto', async () => {
  const app = await AppDriver.open(build([
    { type: 'input', key: 'uno', label: 'Prima', kind: 'text', value: 'Rossi' }, { type: 'input', key: 'due', label: 'Seconda', kind: 'text', value: 'Blu' }, { type: 'text', text: '{a} a {b}' },
    { type: 'button', text: '+1 ', do: [{ act: 'set', key: 'a', to: 'a + 1' }] }, { type: 'button', text: '+1 ', do: [{ act: 'set', key: 'b', to: 'b + 1' }] },
  ], { data: [{ key: 'a', value: '0' }, { key: 'b', value: '0' }] }));
  await app.press('+1 Blu');
  has(app, '0 a 1');
});

test('lavagna: le pedine si trascinano, il resto disegna', () => {
  const { code } = build([{ type: 'drawing_board', pieces: '🔴🔴🔵🔵⚽', pitch: true }]);
  assert.ok(code.includes('"pitch":true') && /"pieces":\["🔴","🔴","🔵","🔵","⚽"\]/.test(code), 'pedine nel gioco');
  const res = checkGame(code);
  assert.ok(res.ok && res.warnings.length === 0, JSON.stringify(res));
});

test('ora nei campi e promemoria in giorni', async () => {
  const { code } = build([{ type: 'input', key: 'ogni', label: 'Ogni', kind: 'number', value: '3', unit: 'giorni' }, { type: 'button', text: 'Ricorda', do: [{ act: 'notify', title: 'a', text: 'b', after: 'ogni * 24 * 60' }] }]);
  assert.ok(/\(ogni \* 24 \* 60\) \* 60/.test(code), 'i giorni diventano secondi');
  const app = await AppDriver.open(build([{ type: 'collection', key: 'pasti', title: 'Pasti', add_text: 'Aggiungi', fields: [{ key: 'chi', label: 'Chi', kind: 'text' }, { key: 'ora', label: 'Ora', kind: 'date' }] }]));
  await app.set('Chi', 'Anna'); await app.press('Salva');
  assert.match(app.screen(), /Anna[^\n]*\d\d:\d\d/);
});

test('memory con le foto dell’utente', async () => {
  const app = await AppDriver.open(build([{ type: 'memory_pairs', cards: 'nipoti.foto' }, { type: 'collection', key: 'nipoti', title: 'Nipoti', add_text: 'Aggiungi', fields: [{ key: 'nome', label: 'Nome', kind: 'text' }, { key: 'foto', label: 'Foto', kind: 'photo' }], start: [{ nome: 'Ada', foto: 'file:///ada.jpg' }, { nome: 'Leo', foto: 'file:///leo.jpg' }] }]));
  const prefix = Object.keys(app.state).find((k) => k.endsWith('cards'))!.slice(0, -5);
  const cards = app.state[`${prefix}cards`] as string[];
  assert.equal(cards.length, 12);
  assert.equal(cards.filter((c) => c === 'file:///ada.jpg').length, 2);
  assert.ok(!app.screen().includes('foto file:///ada.jpg'), 'coperta all’inizio');
});

test('"set x to shake" diventa la lettura del sensore', () => {
  const spec = { data: [{ key: 'forza' }], do: [{ act: 'set', key: 'forza', to: 'shake' }, { act: 'set', key: 'forza', to: 'forza + 1' }] };
  assert.deepEqual(withRealSensors(spec).do, [{ act: 'sensor', sensor: 'shake', key: 'forza' }, { act: 'set', key: 'forza', to: 'forza + 1' }]);
  assert.equal(withRealSensors({ data: [{ key: 'steps' }], do: [{ act: 'set', key: 'n', to: 'steps' }] }).do[0].act, 'set');
});

test('giochi guidati inclinando il telefono', () => {
  const asked = withRightGame('labirinto dove muovo la pallina inclinando il telefono', { sections: [{ title: 'a', items: [{ type: 'arcade', kind: 'maze', hero: '🔴', good: '⭐', bad: '' }] }] });
  assert.equal((asked.sections[0].items[0] as { tilt?: boolean }).tilt, true);
  assert.deepEqual(missingFrom('labirinto dove muovo la pallina inclinando il telefono', asked), []);
  for (const kind of ['snake', 'maze', 'dodge', 'catch', 'shoot', 'breakout']) {
    const { code } = build([{ type: 'arcade', kind, hero: '🔴', good: '⭐', bad: '💣', tilt: true }]);
    assert.ok(code.includes('"tilt":true'), kind);
    const res = checkGame(code);
    assert.ok(res.ok && res.warnings.length === 0, `${kind}: ${JSON.stringify(res)}`);
  }
});

test('difetti trovati dal valutatore: formule, elenchi, testi', async () => {
  const app = await AppDriver.open(build([
    { type: 'text', text: 'Restano {max(0, totale - sum(log.pagine, true))}, record {max(log.pagine)}, minore {min(log.pagine, pagine > 10)}, ultimo [{last(log.nota)}]' },
    { type: 'button', text: 'Letto', do: [{ act: 'add', list: 'log', values: { pagine: '30', nota: "''" } }, { act: 'add', list: 'storico', values: { cosa: "'letto'", giorno: 'today()' } }] },
    { type: 'collection', key: 'log', title: 'Log', add_text: '+', fields: [{ key: 'nota', label: 'Nota', kind: 'text' }, { key: 'pagine', label: 'Pagine', kind: 'number' }] },
    { type: 'text', text: 'Aperto {if(count(log) > 0, 1, 2)' },
  ], { data: [{ key: 'totale', value: '100' }] }));
  has(app, 'Restano 100', 'ultimo []', 'Aperto 2');
  await app.press('Letto');
  has(app, 'Restano 70, record 30, minore 30', 'Aperto 1', 'letto');
});

test('un elenco ripetuto con altri nomi mostra gli stessi dati', async () => {
  const app = await AppDriver.open(build([
    { type: 'collection', key: 'messe', title: 'Messe', add_text: '+', fields: [{ key: 'defunto', label: 'Nome del Defunto', kind: 'text' }, { key: 'nota', label: 'Nota', kind: 'text' }] },
    { type: 'collection', key: 'messe', title: 'Recenti', add_text: '+', fields: [{ key: 'def_name', label: 'Defunto', kind: 'text' }] },
  ]));
  await app.set('Nome del Defunto', 'Anna'); await app.press('Salva');
  assert.equal(app.screen().split('Anna').length - 1, 2);
});

test('respirazione: il cerchio cresce, sta fermo e si restringe', async () => {
  const built = build([{ type: 'timer', title: 'R', phases: [{ name: 'Inspira', seconds: '4' }, { name: 'Trattieni', seconds: '4' }, { name: 'Espira', seconds: '4' }], rounds: '1', do: [{ act: 'vibrate' }] }]);
  const app = await AppDriver.open(built);
  const key = /"swellBind":"(\w+)"/.exec(JSON.stringify(built.ui))![1];
  await app.press('Avvia'); await app.wait(3); const up = Number(app.state[key]);
  await app.wait(3); const still = Number(app.state[key]);
  await app.wait(5); const down = Number(app.state[key]);
  assert.ok(up > 40 && still >= up && down < 60, `${up} ${still} ${down}`);
});

test('le funzioni per conti alla rovescia e distanze', async () => {
  const app = await AppDriver.open(build([{ type: 'text', text: "{distance('41.0, 16.0', '41.001, 16.0')} m, {hoursleft(days('2020-01-01'))} h" }]));
  has(app, '111 m, 0 h');
});

test('difetti del terzo gruppo: indice, valori calcolati, if con quattro valori', async () => {
  const app = await AppDriver.open(build([
    { type: 'text', text: 'Indizio {indizi.testo[passo]} poi {nth(indizi.testo, passo + 2)}. Totale {totale}' }, { type: 'button', text: 'Avanti', do: [{ act: 'set', key: 'passo', to: 'passo + 1' }] },
    { type: 'input', key: 'idea', label: 'Idea', kind: 'text', value: "'Cambio'" },
    { type: 'collection', key: 'indizi', title: 'Indizi', add_text: '+', fields: [{ key: 'testo', label: 'Testo', kind: 'text' }, { key: 'euro', label: 'Euro', kind: 'number' }], start: [{ testo: 'uno', euro: 1 }, { testo: 'due', euro: 2 }, { testo: 'tre', euro: 3 }] },
  ], { data: [{ key: 'passo', value: '0' }, { key: 'totale', value: 'sum(indizi.euro)' }] }));
  has(app, 'Indizio uno poi due. Totale 6', '‹Idea› Cambio');
  await app.press('Avanti');
  has(app, 'Indizio due poi tre');
  assert.match(problemOf([{ type: 'input', key: 'a', label: 'A', kind: 'number' }, { type: 'text', text: '{if(a > 1, 1, 2, 3)}' }]), /if takes 3 values/);
});

test('"lo detto a voce" chiede una registrazione, non che l’app parli', () => {
  const spec = { sections: [{ items: [{ type: 'collection', fields: [{ key: 'v', label: 'Voce', kind: 'audio' }] }] }] };
  assert.deepEqual(missingFrom('diario dei sogni, lo detto a voce', spec), []);
  assert.equal(missingFrom('leggi a voce le frasi', spec).length, 1);
});

test('an app asks only for the permissions it uses', () => {
  const perms = (items: unknown[]) => {
    const built = compileSpec({ name: 'App', sections: [{ title: 'A', items }] });
    assert.ok(built.ok, built.ok ? '' : built.problem);
    const checked = validateGeneratedModule(built.module);
    assert.ok(checked.ok);
    return checked.module.manifest.permissions.slice().sort();
  };
  assert.deepEqual(perms([{ type: 'stopwatch', title: 'Time' }]), ['storage']);
  assert.deepEqual(
    perms([{ type: 'collection', key: 'visits', title: 'Visits', fields: [{ key: 'name', label: 'Name', kind: 'text' }, { key: 'pic', label: 'Photo', kind: 'photo' }] }]),
    ['camera', 'storage']
  );
  const free = (permissions: string[], code: string) => {
    const checked = validateGeneratedModule({
      manifest: { id: 'x', name: 'X', version: '1.0.0', runtime: 'javascript', permissions, entry: 'logic.js', ui: 'ui.json' },
      ui: { type: 'screen', title: 'X', components: [{ type: 'button', text: 'Go', action: 'go' }] }, code,
    });
    assert.ok(checked.ok);
    return checked.module.manifest.permissions.slice().sort();
  };
  assert.deepEqual(free(['camera', 'location'], 'module.exports = { actions: { async go(api) { const { camera } = api; await camera.takePicture(); return {}; } } };'), ['camera']);
  assert.deepEqual(free([], 'module.exports = { actions: { async go(api) { await api.torch.on(); return {}; } } };'), ['torch']);
});

test('chi tocca mentre l’app si sta ancora aprendo non perde i dati salvati', async () => {
  const module = build(
    [{ type: 'button', text: 'Più uno', do: [{ act: 'set', key: 'totale', to: 'totale + 1' }] }, { type: 'stat', label: 'Totale', value: 'totale' }, { type: 'text', text: '{dove}' }],
    { data: [{ key: 'totale', value: '0' }, { key: 'dove', value: '' }], on_open: [{ act: 'locate', key: 'dove' }] },
  );
  const store = { app: JSON.stringify({ totale: 41, dove: '' }) };
  let arrive: (p: unknown) => void = () => {};
  const app = new AppDriver(module, store, { 'location.getCurrentPosition': new Promise((resolve) => { arrive = resolve; }) });
  const opening = app.run('load', {});
  await new Promise((resolve) => setTimeout(resolve, 5));
  await app.press('Più uno');
  assert.equal(JSON.parse(store.app).totale, 42);
  await app.press('Più uno');
  arrive({ latitude: 41.9, longitude: 12.5 });
  await opening;
  has(app, '43', '41.90000, 12.50000');
  await app.press('Più uno');
  assert.equal(JSON.parse(store.app).totale, 44);
});

test('se l’apertura fallisce i dati salvati restano', async () => {
  const module = build(
    [{ type: 'button', text: 'Più uno', do: [{ act: 'set', key: 'totale', to: 'totale + 1' }] }, { type: 'stat', label: 'Totale', value: 'totale' }, { type: 'text', text: '{dove}' }],
    { data: [{ key: 'totale', value: '0' }, { key: 'dove', value: '' }], on_open: [{ act: 'locate', key: 'dove' }] },
  );
  const store = { app: JSON.stringify({ totale: 41, dove: '' }) };
  const app = new AppDriver(module, store, { 'location.getCurrentPosition': new Error('Permesso posizione negato') });
  await app.run('load', {});
  has(app, '41', 'Permesso posizione negato');
  await app.press('Più uno');
  assert.equal(JSON.parse(store.app).totale, 42);
});

test('lo specchio arriva allo schermo e chiede la fotocamera', () => {
  const module = build([{ type: 'mirror' }]);
  assert.ok(JSON.stringify(module.ui).includes('"mirror"'));
  assert.ok(module.manifest.permissions.includes('camera'));
});
