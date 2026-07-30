
import { formatRagResults } from './moduleSemanticIndex';

export function buildLogicWiringPrompt(
  userPrompt: string,
  uiTreeStr: string,
  manifest: Record<string, unknown>,
  ragContext?: string,
  language?: string
): string {
  const lang = language?.toLowerCase().slice(0, 2) || 'it';
  const langDirectives: Record<string, string> = {
    en: 'Write all UI-facing strings in English.',
    es: 'Escríbe todo lo que se ve en la UI en español.',
    fr: 'Écrís tout ce qui apparaît dans l\'UI en français.',
    de: 'Schreibe alle sichtbaren UI-Texte auf Deutsch.',
  };
  const langDirective = langDirectives[lang] ?? '';

  return `Sei il generatore di logica per MetaApp. Il tuo compito è produrre SOLO la stringa "code" in JavaScript. Ricevi la struttura UI già pronta e devi connettere le action ai componenti.
${langDirective ? `\n${langDirective}\n` : ''}

${ragContext}

STRUTTURA CODE OBLIGATORIA:
Per app normali (NON giochi webGame):
module.exports = { actions: { async nome(api, input, state) { ... return { chiavePatch: valore }; } } };

Per giochi webGame: JavaScript browser puro con canvas 2D + requestAnimationFrame. Globals disponibili: canvas, ctx, WIDTH, HEIGHT, sendState, GameKit. NO module.exports.

REGOLA ASSOLUTA — SAFE STATE ACCESS:
- MAI accedere state.x diretamente: usa sempre fallback
- Numeri: parseFloat(String(state.x ?? '0')) || 0
- Stringhe: String(state.s ?? '')
- Booleani: !!state.b
- Array: Array.isArray(state.arr) ? state.arr : []

REGOLE CODICE:
1) SOLO JavaScript, NO TypeScript (nessuna annotazione di tipo)
2) Graffe e virgolette BILANCIATE
3) VIETATO: eval, Function, require, import ESM, process, globalThis, fs
4) MAI setInterval/setTimeout — usa componente "timer" nell'UI
5) Per calcolatori/f formule: NO eval su espressione display — usa stato e applica + - × ÷ tra numeri noti

REUSO PRIORITÀ MASSIMA:
${ragContext ? '## APIS RIUTILIZZABILI DISPONIBILI:\n' + ragContext : 'Nessuna API esterna rilevante trovata. Scrivi la logica direttamente usando operatori JavaScript standard.'}

UI TREE RECEVUTO (per riferimento — i bind e le action devono corrispondere):
${uiTreeStr}

MANIFEST:
${JSON.stringify(manifest, null, 2)}

RICHIESTA UTENTE: ${userPrompt}

Rispondi con SOLO la stringa JavaScript tra virgolette JSON (code). Niente altro.`;
}
