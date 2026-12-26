/**
 * Misura un modello con lo stesso percorso dell'app: prompt, streaming, validazione e collaudo.
 *   npx tsx tools/bench-model.ts gemma4:e4b-mlx [richieste, es. 1,2,6, tutte, nuove o n1,2,6] [cartella risultati]
 * BENCH_CONFIRM=1 passa prima dalla proposta, accettata così com'è.
 * BENCH_PROMPTS=richieste.json usa un elenco di richieste proprio.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { generateModule } from '../src/ai/aiClient';
import { proposeApp } from '../src/ai/proposal';
import { defaultSettings } from '../src/settings/settingsStore';
import { smokeTestModule } from '../src/modules/smokeTest';
import { specOf } from '../src/blocks/compile';
import { FakeXhr } from '../tests/fakeXhr';

/** Conserva le risposte grezze e permette di provare altri parametri: BENCH_BODY='{"think":false}'. */
const override = JSON.parse(process.env.BENCH_BODY ?? '{}');
const raws: string[] = [];
class RecordingXhr extends FakeXhr {
  async send(body: string) {
    const sent = JSON.parse(body);
    await super.send(JSON.stringify({ ...sent, ...override, options: { ...sent.options, ...override.options } }));
    raws.push(this.responseText);
  }
}
(globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest = RecordingXhr;
const problems: string[] = [];
console.log = (...args: unknown[]) => {
  const m = String(args[0]).match(/"scope": "aiClient[^]*?"message": "([^]*?)",\n/);
  if (m) problems.push(m[1]);
};

/** Ricompone testo e ragionamento dal flusso NDJSON di Ollama. */
function readRaw(raw: string) {
  let text = '', thinking = '', tokens = 0;
  for (const line of raw.split('\n')) {
    try {
      const e = JSON.parse(line);
      text += e.message?.content ?? '';
      thinking += e.message?.thinking ?? '';
      tokens = e.eval_count ?? tokens;
    } catch { /* riga incompleta */ }
  }
  return { text, thinking, tokens };
}

const PROMPTS = [
  'crea una calcolatrice app',
  'Un diario di palestra: scelgo l’esercizio, segno serie, ripetizioni e peso, e vedo un grafico dei progressi',
  'Un quiz sulle capitali del mondo con quattro risposte, punteggio e storico dei risultati',
  'lista della spesa con categorie',
  'Un’app per sopralluoghi: scatto una foto, salvo la posizione GPS, aggiungo una nota e rivedo tutto in un elenco',
  'Un gioco spaziale: trascino l’astronave per schivare asteroidi, con livelli e record',
  'convertitore di unità per cucina',
  'Un diario dell’umore con un grafico delle ultime settimane',
  'tris per due giocatori sullo stesso telefono',
  'timer per la pasta con diversi formati e avviso quando è pronta',
  'generatore di password con lunghezza e simboli a scelta',
  'gioco dell’impiccato',
  'rubrica dei prestiti: chi mi deve dei soldi e quanto, con totale',
  'quanti giorni mancano ai miei eventi importanti',
  // Da qui in poi: richieste di controllo, da non usare per mettere a punto prompt ed esempi.
  'turni delle pulizie tra coinquilini',
  'prendo al volo le stelle con un cestino, gioco per bambini',
  'le mie ricette con ingredienti e preparazione',
  'calcola il mio IMC e dimmi se sono nella norma',
  'cronometro per allenamento: 30 secondi di lavoro e 10 di pausa, per 8 giri',
  'libri letti con voto da 1 a 5 e una nota',
];

/** Richieste scritte prima di provare le app a blocchi e mai usate per metterle a punto: `nuove`. */
const NEW_PROMPTS = [
  'voglio una app che emetta un suono',
  'un pianoforte con le note',
  'semaforo per bambini che cambia colore da solo',
  'tieni il punteggio di una partita a briscola tra due squadre',
  'quanta acqua bevo ogni giorno, con obiettivo',
  'dividi il conto al ristorante con la mancia',
  'lancia due dadi e dimmi la somma',
  'non so cosa mangiare stasera, scegli tu tra i miei piatti',
  'registro delle medicine da prendere con orari e se le ho prese',
  'impara i vocaboli inglesi con le mie schede',
  'gioco del serpente',
  'un gatto che salta gli ostacoli',
  'app per meditare con respiro guidato: inspira, trattieni, espira',
  'tecnica del pomodoro',
  'spese di viaggio divise per categoria con grafico',
  'torcia con SOS',
  'scansiona un codice a barre e salvalo con il nome del prodotto',
  'dove ho parcheggiato la macchina',
  'indovina il numero da 1 a 100',
  'calcola quanto pago di mutuo al mese',
  'diario dei sogni',
  'misura il rumore del battito: tocco a tempo e mi dice i BPM',
  'forza quattro contro il telefono',
  'lavagna per disegnare con il dito',
  'le piante di casa e quando annaffiarle',
  'oracolo che risponde alle domande con sì, no o forse, e lo dice a voce',
  'quanti giorni ho vissuto',
  'manutenzione della moto con chilometri e prossimo tagliando',
  'meteo di domani nella mia città',
  'simulatore di sistema solare in 3D',
];

async function main() {
  const [model = 'gemma4:e4b-mlx', which = 'tutte', out = ''] = process.argv.slice(2);
  const url = process.env.OLLAMA_URL ?? 'http://127.0.0.1:11434';
  if (out) mkdirSync(out, { recursive: true });
  const file = process.env.BENCH_PROMPTS;
  const fresh = which.startsWith('n');
  const chosen = (file ? (JSON.parse(readFileSync(file, 'utf8')) as string[]) : fresh ? NEW_PROMPTS : PROMPTS).map((prompt, i) => ({ prompt, i })).filter(({ i }) => which === 'tutte' || which === 'nuove' || which.replace(/^n/, '').split(',').includes(String(i + 1)));
  let passed = 0;
  let clean = 0;
  for (const { prompt, i } of chosen) {
    raws.length = problems.length = 0;
    const start = Date.now();
    const opts = { provider: { ...defaultSettings(), provider: 'ollama' as const, ollamaUrl: url, ollamaModel: model }, language: 'it' };
    const plan = process.env.BENCH_CONFIRM ? await proposeApp(prompt, opts).catch(() => undefined) : undefined;
    if (plan) console.info(`   ${plan.name}: ${plan.points.join(' / ')}${plan.cannot.map((c) => ` [NO ${c.words}]`).join('')}`);
    if (plan && plan.points.length === 0) { console.info(`RIFIUTATA | ${prompt.slice(0, 50)}`); continue; }
    const res = await generateModule(prompt, { ...opts, points: plan?.points });
    const seconds = Math.round((Date.now() - start) / 1000);
    if (res.ok) passed++;
    const smoke = res.ok ? await smokeTestModule(res.data) : undefined;
    const warnings = smoke?.ok ? smoke.warnings : [];
    if (res.ok && warnings.length === 0) clean++;
    console.info(`${res.ok ? 'OK ' : 'NO '} ${seconds}s ${res.ok ? `${raws.length} risposte, ${warnings.length} avvisi, ${specOf(res.data.code) ? 'blocchi' : 'codice libero'}` : `${res.code}: ${res.error.slice(0, 300)}`} | ${prompt.slice(0, 50)}`);
    for (const p of problems) console.info(`      scartata: ${p.slice(0, 500)}`);
    if (res.ok && res.missing) console.info(`      non mantiene: ${res.missing.join(' / ')}`);
    for (const w of warnings) console.info(`      resta: ${w.slice(0, 300)}`);
    if (!out) continue;
    if (res.ok) writeFileSync(`${out}/${i + 1}.json`, JSON.stringify(res.data, null, 2));
    raws.forEach((raw, n) => {
      const r = readRaw(raw);
      writeFileSync(`${out}/${i + 1}-risposta${n + 1}.txt`, `${r.text}\n\n===== ragionamento (${r.tokens} token in tutto) =====\n${r.thinking}`);
    });
  }
  console.info(`${passed} avviabili su ${chosen.length}, ${clean} senza difetti rilevati`);
}

void main();
