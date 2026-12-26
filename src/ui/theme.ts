/** Token visivi condivisi da tutte le schermate dell'app host. */
// L'app è in bianco e nero: il colore arriva solo dalle mini-app, e per questo si nota.
export const C = {
  bg: '#0a0a0d',
  surface: '#16161b',
  raised: '#212128',
  border: '#2e2e38',
  text: '#ffffff',
  muted: '#a9a9b8',
  faint: '#858595',
  primary: '#ffffff',
  onPrimary: '#0a0a0d',
  primarySoft: '#26262e',
  success: '#46e3a0',
  successSoft: '#0f2a20',
  error: '#ff7a7a',
  errorSoft: '#33151b',
  warning: '#ffc24d',
};

export const R = { sm: 12, md: 18, lg: 28, xl: 36 };

/** Titoli grandi: stretti e pesantissimi. */
export const DISPLAY = { fontWeight: '900', letterSpacing: -1.2, color: C.text } as const;

/** Colori delle icone quando il modulo non ne dichiara uno: stabili per id. */
const FALLBACK_COLORS = ['#7c6cff', '#0ea5e9', '#10b981', '#f59e0b', '#ef4f7b', '#e8622c', '#14b8a6', '#a855f7'];

export function colorFor(id: string, color?: string): string {
  if (color) return color;
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return FALLBACK_COLORS[h % FALLBACK_COLORS.length];
}

/** Accetta anche #rgb e rgb(…): li scrivono i modelli e l'editor dei colori. */
const channels = (color: string) => {
  const short = color.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])[0-9a-f]?$/i);
  if (short) return short.slice(1).map((x) => parseInt(x + x, 16));
  const m = color.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i);
  if (m) return m.slice(1).map((x) => parseInt(x, 16));
  const rgb = color.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
  return rgb ? rgb.slice(1).map(Number) : null;
};
const toHex = (rgb: number[]) => '#' + rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');

/** `amount` 0 = `a`, 1 = `b`. Un colore scritto in modo insolito torna com'è. */
export function mix(a: string, b: string, amount: number): string {
  const [x, y] = [channels(a), channels(b)];
  return x && y ? toHex(x.map((v, i) => v + (y[i] - v) * amount)) : a;
}

export function luminance(hex: string): number {
  const rgb = channels(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((x) => {
    const v = x / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Ruota la tinta: dà il secondo colore delle sfumature. */
export function shift(hex: string, degrees: number): string {
  const rgb = channels(hex);
  if (!rgb) return hex;
  const [r, g, b] = rgb;
  const a = (degrees * Math.PI) / 180;
  const [c, k] = [Math.cos(a), Math.sin(a)];
  return toHex([
    r * (0.213 + c * 0.787 - k * 0.213) + g * (0.715 - c * 0.715 - k * 0.715) + b * (0.072 - c * 0.072 + k * 0.928),
    r * (0.213 - c * 0.213 + k * 0.143) + g * (0.715 + c * 0.285 + k * 0.14) + b * (0.072 - c * 0.072 - k * 0.283),
    r * (0.213 - c * 0.213 - k * 0.787) + g * (0.715 - c * 0.715 + k * 0.715) + b * (0.072 + c * 0.928 + k * 0.072),
  ]);
}

/** Lo stesso colore, scurito quanto basta perché il testo bianco si legga bene. */
export function deep(hex: string, wanted = 4.6): string {
  let out = channels(hex) ? toHex(channels(hex)!) : '#3a3a48';
  for (let i = 0; i < 20 && contrast(out, '#ffffff') < wanted; i++) out = mix(out, '#000000', 0.08);
  return out;
}

/** Il colore dell'app aperta, in cima allo schermo: pieno quanto lo permettono i testi che ci stanno sopra. */
export function crown(theme: { bg: string; primary: string; text: string; muted: string }): string {
  // Su fondo scuro si scurisce il colore, senza mescolarlo al fondo: l'arancione resta arancione e non diventa marrone.
  const dark = luminance(theme.bg) < 0.2;
  let top = theme.bg;
  for (let k = 0.02; k <= (dark ? 0.6 : 0.46); k += 0.02) {
    const next = mix(theme.bg, dark ? mix(theme.primary, '#000000', 1 - k) : theme.primary, dark ? Math.min(1, k * 5) : k);
    if (contrast(next, theme.text) < 5 || contrast(next, theme.muted) < 4.5 || contrast(next, theme.primary) < 3) break;
    top = next;
  }
  return top;
}

/** Sfumatura nativa: non serve alcuna libreria e non pesa sulle liste lunghe. */
export const gradient = (css: string) => ({ experimental_backgroundImage: css }) as const;

/** Testo leggibile su uno sfondo qualsiasi scelto dall'AI. */
export function readableOn(hex: string): string {
  return luminance(hex) > 0.26 ? '#10131a' : '#ffffff';
}
