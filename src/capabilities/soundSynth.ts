/**
 * Sintetizzatore: ogni suono nasce da una formula, senza file audio da scaricare.
 * Restituisce un WAV mono a 16 bit.
 */
const RATE = 22050;

type Wave = 'sine' | 'square' | 'saw' | 'triangle' | 'noise';
type Tone = {
  /** Inizio e durata in secondi. */
  at?: number;
  len: number;
  /** Frequenza iniziale e finale. */
  from: number;
  to?: number;
  wave?: Wave;
  vol?: number;
  /** Velocità con cui il suono si spegne: 0 = costante. */
  decay?: number;
  /** Tremolio: frequenza in Hz. */
  wobble?: number;
  /** Rumore ovattato: 0 chiaro, 1 scuro. */
  dark?: number;
};

const chord = (notes: number[], step: number, len: number, extra: Partial<Tone> = {}): Tone[] =>
  notes.map((from, i) => ({ from, at: i * step, len, decay: 5, ...extra }));

const SOUNDS = {
  beep: [{ from: 880, len: 0.18 }],
  click: [{ from: 1800, len: 0.03, decay: 60, wave: 'square', vol: 0.5 }],
  bell: [{ from: 880, len: 1.8, decay: 3 }, { from: 2217, len: 1.4, decay: 5, vol: 0.4 }, { from: 3520, len: 0.8, decay: 8, vol: 0.2 }],
  gong: [{ from: 110, len: 3, decay: 1.4 }, { from: 173, len: 2.5, decay: 1.8, vol: 0.6 }, { from: 291, len: 2, decay: 2.5, vol: 0.4 }],
  alarm: [0, 0.25, 0.5, 1, 1.25, 1.5].map((at) => ({ from: 1000, at, len: 0.15, wave: 'square' as const, vol: 0.6 })),
  siren: [{ from: 500, to: 1200, len: 0.8 }, { from: 1200, to: 500, at: 0.8, len: 0.8 }],
  whistle: [{ from: 2300, len: 0.6, wobble: 28 }],
  horn: [{ from: 220, len: 0.7, wave: 'saw', vol: 0.6 }, { from: 277, len: 0.7, wave: 'saw', vol: 0.6 }],
  buzzer: [{ from: 120, len: 0.6, wave: 'square', vol: 0.7 }],
  success: chord([523, 659, 784, 1047], 0.09, 0.35),
  error: chord([330, 220], 0.16, 0.25, { wave: 'square', vol: 0.5 }),
  coin: chord([988, 1319], 0.07, 0.4, { wave: 'square', vol: 0.4, decay: 7 }),
  jump: [{ from: 280, to: 760, len: 0.18, wave: 'square', vol: 0.4 }],
  laser: [{ from: 1500, to: 160, len: 0.25, wave: 'saw', vol: 0.5, decay: 5 }],
  explosion: [{ from: 1, len: 1.1, wave: 'noise', decay: 4, dark: 0.85 }, { from: 90, to: 35, len: 0.6, decay: 5 }],
  kick: [{ from: 150, to: 45, len: 0.3, decay: 10 }],
  snare: [{ from: 1, len: 0.2, wave: 'noise', decay: 18, vol: 0.8 }, { from: 190, len: 0.12, decay: 18, vol: 0.6 }],
  hihat: [{ from: 1, len: 0.07, wave: 'noise', decay: 50, vol: 0.5 }],
  clap: [0, 0.015, 0.03].map((at) => ({ from: 1, at, len: 0.14, wave: 'noise' as const, decay: 28, vol: 0.6, dark: 0.3 })),
  applause: Array.from({ length: 70 }, (_, n) => ({ from: 1, at: 0.05 + ((n * 0.618) % 1) * 2.6, len: 0.09, wave: 'noise' as const, decay: 38, vol: 0.3, dark: 0.25 })),
  scratch: [{ from: 300, to: 1900, len: 0.12, wave: 'saw', vol: 0.35 }, { from: 1, len: 0.12, wave: 'noise', vol: 0.5, dark: 0.5 }, { from: 1700, to: 250, at: 0.14, len: 0.16, wave: 'saw', vol: 0.35 }, { from: 1, at: 0.14, len: 0.16, wave: 'noise', vol: 0.5, dark: 0.4 }, { from: 350, to: 1500, at: 0.34, len: 0.08, wave: 'saw', vol: 0.35 }],
  tom: [{ from: 210, to: 90, len: 0.35, decay: 8 }],
  cymbal: [{ from: 1, len: 1.2, wave: 'noise', decay: 4, vol: 0.5 }],
  bird: [0, 0.16, 0.32, 0.6, 0.72].map((at) => ({ from: 3000, to: 4200, at, len: 0.1, decay: 6 })),
  heartbeat: [{ from: 65, to: 45, len: 0.16, decay: 12 }, { from: 60, to: 40, at: 0.26, len: 0.18, decay: 12, vol: 0.8 }, { from: 1, at: 0.9, len: 0.01, vol: 0 }],
  phone: [0, 0.5].flatMap((at) => [{ from: 440, at, len: 0.4, wobble: 20 }, { from: 480, at, len: 0.4, wobble: 20 }]),
  rain: [{ from: 1, len: 4, wave: 'noise', dark: 0.45, vol: 0.5 }],
  ocean: [{ from: 1, len: 6, wave: 'noise', dark: 0.93, wobble: 0.1667, vol: 1 }],
  wind: [{ from: 1, len: 6, wave: 'noise', dark: 0.97, wobble: 0.3334, vol: 1 }],
  noise: [{ from: 1, len: 3, wave: 'noise', vol: 0.4 }],
} satisfies Record<string, Tone[]>;

export const SOUND_NAMES = Object.keys(SOUNDS);
/** Suoni di sottofondo: hanno senso ripetuti. */
export const LOOPING_SOUNDS = ['rain', 'ocean', 'wind', 'noise', 'heartbeat', 'siren', 'alarm'];

const STEPS: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11, do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11 };

/** "C4", "F#5", "Sol4" o una frequenza "440" → Hz. */
export function noteFrequency(note: string): number | undefined {
  const text = note.trim().toLowerCase();
  if (/^\d+(\.\d+)?$/.test(text)) return Math.min(12000, Math.max(20, Number(text)));
  const m = text.match(/^(do|re|mi|fa|sol|la|si|[a-g])([#b♯♭]?)(\d?)$/);
  if (!m) return undefined;
  const semitone = STEPS[m[1]] + (/[#♯]/.test(m[2]) ? 1 : m[2] ? -1 : 0);
  return 440 * Math.pow(2, (semitone - 9) / 12 + (Number(m[3] || 4) - 4));
}

/** Un nome ("bell"), una nota ("C4") o una melodia ("C4 E4 G4:2 -"): ":2" allunga, "-" è una pausa. */
export function tonesFor(sound: string): Tone[] {
  const known = SOUNDS[sound.trim().toLowerCase() as keyof typeof SOUNDS] as Tone[] | undefined;
  if (known) return known;
  // "tick 120 4": un giro di metronomo lungo esattamente 4 battiti, così ripetuto resta a tempo.
  const tick = sound.trim().toLowerCase().match(/^tick\s+([\d.]+)(?:\s+(\d+))?/);
  if (tick) {
    const beat = 60 / Math.min(300, Math.max(20, Number(tick[1]) || 60));
    const beats = Math.min(12, Math.max(1, Number(tick[2]) || 1));
    return [...Array.from({ length: beats }, (_, i): Tone => ({ from: i === 0 && beats > 1 ? 1760 : 1100, at: i * beat, len: 0.05, decay: 45 })), { from: 100, len: beats * beat, vol: 0 }];
  }
  const parts = sound.trim().split(/[\s,]+/).slice(0, 200);
  const tones: Tone[] = [];
  const beat = 0.28;
  let at = 0;
  for (const part of parts) {
    const [note, length] = part.split(':');
    const beats = Math.min(8, Math.max(0.25, Number(length) || 1));
    const from = noteFrequency(note);
    const len = parts.length === 1 ? 1.2 : beat * beats * 1.6;
    if (from) tones.push({ from, at, len, decay: 4 }, { from: from * 2, at, len, decay: 7, vol: 0.35 }, { from: from * 3, at, len, decay: 10, vol: 0.12 });
    at += beat * beats;
  }
  return tones.length > 0 ? tones : SOUNDS.beep;
}

function sample(wave: Wave, phase: number): number {
  const p = phase - Math.floor(phase);
  if (wave === 'square') return p < 0.5 ? 0.7 : -0.7;
  if (wave === 'saw') return 2 * p - 1;
  if (wave === 'triangle') return 1 - 4 * Math.abs(p - 0.5);
  return Math.sin(2 * Math.PI * p);
}

export function renderWav(tones: Tone[]): Uint8Array {
  const seconds = Math.min(60, Math.max(...tones.map((t) => (t.at ?? 0) + t.len)));
  const mix = new Float32Array(Math.ceil(seconds * RATE));
  for (const t of tones) {
    const start = Math.floor((t.at ?? 0) * RATE);
    const count = Math.min(mix.length - start, Math.floor(t.len * RATE));
    // Pochi millisecondi di salita e discesa evitano gli scatti agli estremi.
    const edge = Math.min(count / 4, RATE * 0.004);
    let phase = 0;
    let low = 0;
    for (let i = 0; i < count; i++) {
      const s = i / RATE;
      phase += (t.from + ((t.to ?? t.from) - t.from) * (i / count)) / RATE;
      let v: number;
      if (t.wave === 'noise') {
        const dark = t.dark ?? 0;
        low += (Math.random() * 2 - 1 - low) * (1 - dark);
        v = low * (1 + dark * 5);
      } else v = sample(t.wave ?? 'sine', phase);
      const fade = Math.min(1, i / edge, (count - i) / edge);
      const wobble = t.wobble ? 0.65 - 0.35 * Math.cos(2 * Math.PI * t.wobble * s) : 1;
      mix[start + i] += v * (t.vol ?? 1) * Math.exp(-(t.decay ?? 0) * s) * fade * wobble;
    }
  }
  const peak = mix.reduce((m, v) => Math.max(m, Math.abs(v)), 0.001);
  const gain = 0.85 / Math.max(peak, 0.85);
  const out = new Uint8Array(44 + mix.length * 2);
  const view = new DataView(out.buffer);
  const text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) out[at + i] = s.charCodeAt(i); };
  text(0, 'RIFF'); view.setUint32(4, 36 + mix.length * 2, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, mix.length * 2, true);
  for (let i = 0; i < mix.length; i++) view.setInt16(44 + i * 2, Math.round(mix[i] * gain * 32767), true);
  return out;
}
