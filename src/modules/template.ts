export function formatNumber(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** Legge "utente.nome" o "opzioni[1].testo" dallo stato; una chiave con lo stesso nome esatto ha la precedenza. */
export function readPath(state: Record<string, unknown>, path: string): unknown {
  if (path in state) return state[path];
  let value: unknown = state;
  for (const part of path.replace(/\[\s*(\w+)\s*\]/g, '.$1').split('.')) {
    if (value == null || typeof value !== 'object') return undefined;
    value = Object.prototype.hasOwnProperty.call(value, part) ? (value as Record<string, unknown>)[part] : undefined;
  }
  return value;
}

/** I modelli scrivono anche {{state.x}} e, a volte, dimenticano una graffa finale. */
const TEMPLATE = /\{\{\s*(?:state\.)?([\w.[\]-]+?)\s*\}\}?/g;

export function templateKeys(text: string): string[] {
  return [...text.matchAll(TEMPLATE)].map((m) => m[1]);
}

export function interpolate(text: string, state: Record<string, unknown>): string {
  return text.replace(TEMPLATE, (_, key: string) => {
    const v = readPath(state, key);
    if (v == null) return '';
    return typeof v === 'number' ? formatNumber(v) : typeof v === 'object' ? '' : String(v);
  });
}

/** Sostituisce i segnaposto in `actionInput`: "{{x}}" da solo passa il valore originale, non il suo testo. */
export function resolveInput(input: Record<string, unknown> | undefined, state: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input ?? {})) {
    if (typeof value !== 'string' || !value.includes('{{')) {
      out[key] = value;
      continue;
    }
    const whole = value.match(/^\{\{\s*(?:state\.)?([\w.[\]-]+?)\s*\}\}?$/);
    out[key] = whole ? readPath(state, whole[1]) : interpolate(value, state);
  }
  return out;
}
