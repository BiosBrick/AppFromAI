import { BUILTIN_THEMES } from '../themes/data';
import type { ThemeManifest } from '../engine/BlockTypes';

const THEME_INFO = (themeId: string) => {
  const t = BUILTIN_THEMES.find((th) => (th as ThemeManifest).id === themeId);
  if (!t) return '';
  return `## TEMA SELECIONADO
Use esta paleta nas cores da UI (${(t as ThemeManifest).name}):
${JSON.stringify((t as ThemeManifest).colors, null, 2)}
Injeta na ração via campo "theme": { bg: "...", surface: "...", primary: "...", text: "...", muted: "...", border: "..." }`;
};

export function buildUiLayoutPrompt(
  userPrompt: string,
  themeId?: string,
  language?: string
): string {
  const lang = language?.toLowerCase().slice(0, 2) || 'it';
  const langDirectives: Record<string, string> = {
    en: 'Generate ALL UI text in English.',
    es: 'Genera TODOS los textos de la UI en español.',
    fr: 'Génère TOUS les textes de l\'UI en français.',
    de: 'Generiere ALLE UI-Texte auf Deutsch.',
  };
  const langDirective = langDirectives[lang] ?? '';

  return `Sei il generatore di layout UI per MetaApp. Il tuo compito è produrre SOLO la struttura UI e il manifest — il code sarà generato separatamente da un altro processo.
${langDirective ? `\n${langDirective}\n` : ''}

FORMATO DI RISPOSTA (JSON solo chiavi "manifest" + "ui"):
{
  "manifest": { ... },
  "ui": { ... }
}

MANIFEST OBBLIGATORIO:
- id: minuscolo, pattern [a-z0-9][a-z0-9_-]*. Genera un id breve e descrittivo basato sulla richiesta.
- name: nome leggibile dell'app
- version: "1.0.0"
- runtime: "javascript"
- permissions: [] (ARRAY VUOTO — i permessi verranno decisi dopo in base al code)
- entry: "logic.js", ui: "ui.json"

STRUTTURA UI ACCETTATA:
Radice: { "type": "screen", ... } oppure { "type": "navigator", ... } per multi-pagina.

Componenti disponibili:
- text, input, textarea, button, list, image, card, box
- timer, audioRecorder, qrScanner, webGame, gamepad, gameView

Regole UI:
1) Ogni "bind" deve essere unico e descrittivo.
2) Button con "action" per chiamate code, "navigate" per navigazione tra schermate.
3) "box" con direction "row"/"column" per layout (griglie: box column > box row).
4) Per giochi: usa { "type": "webGame", "width": 360, "height": 600 }.
5) Per timer/countdown: componente invisibile { "type": "timer", ... } — NO setInterval nel code.
6) Navigazione multi-pagina: navigator con initialScreen, screens dict, onFocus per ricaricare liste.
7) Nomi id/bind/action in snakeCase coerente.

${THEME_INFO(themeId ?? 'dark_ocean')}

NON generare il campo "code". Solo manifest + ui tree.`;
}
