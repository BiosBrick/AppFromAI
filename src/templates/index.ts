import type { GeneratedModulePayload } from '../types/generatedModule';
import { breakout } from './breakout';
import { expenses, focus, habits, shopping, splitBill } from './tools';

/** Testi di un modello: italiano o inglese, usato per tutte le altre lingue. */
export type Pick2 = (it: string, en: string) => string;

export type AppTemplate = {
  id: string;
  build: (t: Pick2) => { description: string; module: GeneratedModulePayload };
};

/** App complete che funzionano subito, senza AI né rete. Sono moduli normali: si possono modificare con l'AI. */
export const TEMPLATES: AppTemplate[] = [
  { id: 'habits', build: habits },
  { id: 'expenses', build: expenses },
  { id: 'breakout', build: breakout },
  { id: 'focus', build: focus },
  { id: 'split-bill', build: splitBill },
  { id: 'shopping', build: shopping },
];

export function buildTemplate(template: AppTemplate, lang: string) {
  return template.build((it, en) => (lang === 'it' ? it : en));
}
