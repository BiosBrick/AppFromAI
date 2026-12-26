import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import type { CapabilityRegistry } from './capabilityRegistry';
import { renderWav, tonesFor } from './soundSynth';

/** Quanti suoni possono sovrapporsi, per esempio più tasti di un pianoforte. */
const MAX_VOICES = 6;
/** Va aumentato quando cambia il sintetizzatore, per non riusare i file già creati. */
const CACHE = 'genapp_sounds_v2';

function soundFile(sound: string): string {
  const dir = new Directory(Paths.cache, CACHE);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  let hash = 7;
  for (const c of sound) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  const file = new File(dir, `${sound.replace(/[^a-z0-9]/gi, '').slice(0, 20)}-${hash}.wav`);
  if (!file.exists) file.write(renderWav(tonesFor(sound)));
  return file.uri;
}

export function createSoundCapability(registry: CapabilityRegistry) {
  let voices: AudioPlayer[] = [];
  let ready = false;

  const release = (voice: AudioPlayer) => {
    voices = voices.filter((v) => v !== voice);
    try { voice.pause(); voice.remove(); } catch { /* già scaricato */ }
  };
  const stop = async () => { [...voices].forEach(release); };

  return {
    /** Nome di un suono, una nota ("C4") o una melodia ("C4 E4 G4"). */
    async play(sound: string, opts?: { loop?: boolean }): Promise<void> {
      if (!ready) {
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        ready = true;
      }
      const voice = createAudioPlayer(soundFile(String(sound || 'beep').slice(0, 600)));
      // Un suono continuo prende il posto del precedente: due metronomi insieme non servono mai.
      if (opts?.loop) voices.filter((v) => v.loop).forEach(release);
      if (voices.length >= MAX_VOICES) release(voices[0]);
      voices.push(voice);
      registry.register('sound', stop);
      voice.loop = Boolean(opts?.loop);
      voice.addListener('playbackStatusUpdate', (s) => { if (s.didJustFinish && !voice.loop) release(voice); });
      voice.play();
    },
    stop,
  };
}
