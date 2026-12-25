/** Token visivi condivisi da tutte le schermate dell'app host. */
export const C = {
  bg: '#090c14',
  surface: '#121724',
  raised: '#1b2233',
  border: '#262f44',
  text: '#f2f4fa',
  muted: '#98a3bb',
  faint: '#66718a',
  primary: '#7c6cff',
  primarySoft: '#211d45',
  success: '#3ddc97',
  successSoft: '#0d2a20',
  error: '#ff7a7a',
  errorSoft: '#2c1319',
  warning: '#ffc24d',
};

export const R = { sm: 10, md: 16, lg: 24 };

/** Colori delle icone quando il modulo non ne dichiara uno: stabili per id. */
const FALLBACK_COLORS = ['#7c6cff', '#0ea5e9', '#10b981', '#f59e0b', '#ef4f7b', '#e8622c', '#14b8a6', '#a855f7'];

export function colorFor(id: string, color?: string): string {
  if (color) return color;
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return FALLBACK_COLORS[h % FALLBACK_COLORS.length];
}

/** Testo leggibile su uno sfondo qualsiasi scelto dall'AI. */
export function readableOn(hex: string): string {
  const m = hex.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i);
  if (!m) return '#ffffff';
  const [r, g, b] = m.slice(1).map((x) => {
    const v = parseInt(x, 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.36 ? '#10131a' : '#ffffff';
}
