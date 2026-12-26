import { AudioModule, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import type { AudioRecorder } from 'expo-audio';
import type { CapabilityRegistry } from './capabilityRegistry';

export function createAudioRecorderCapability(registry: CapabilityRegistry) {
  let active: AudioRecorder | null = null;
  /** Registratore usato solo per misurare il volume. */
  let meter: AudioRecorder | null = null;
  /** Avvio in corso: le letture sovrapposte aspettano lo stesso microfono. */
  let starting: Promise<void> | null = null;
  /** Cambia a ogni chiusura: un avvio rimasto indietro non deve accendere il microfono. */
  let session = 0;

  const stopMeter = async () => {
    session++;
    starting = null;
    const rec = meter;
    meter = null;
    registry.unregister('noiseMeter');
    try { await rec?.stop(); } catch { /* ignora */ }
    if (rec) await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
  };

  const startMeter = async () => {
    const mine = ++session;
    // Registrato prima di accendere: se l'app si chiude durante l'avvio, l'avvio si ferma.
    registry.register('noiseMeter', stopMeter);
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) throw new Error('Permesso microfono negato');
    if (mine !== session) throw new Error('Misura interrotta');
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    const recording = new AudioModule.AudioRecorder({ ...RecordingPresets.LOW_QUALITY, isMeteringEnabled: true });
    await recording.prepareToRecordAsync();
    if (mine !== session) {
      try { await recording.stop(); } catch { /* mai partito */ }
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      throw new Error('Misura interrotta');
    }
    recording.record();
    meter = recording;
  };

  const forceStop = async () => {
    if (!active) return;
    const rec = active;
    active = null;
    registry.unregister('audioRecorder');
    try { await rec.stop(); } catch { /* ignora */ }
    try { await setAudioModeAsync({ allowsRecording: false }); } catch { /* ignora */ }
  };

  return {
    async start() {
      if (active) throw new Error('Registrazione già attiva');
      await stopMeter();
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) throw new Error('Permesso microfono negato');
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      const recording = new AudioModule.AudioRecorder(RecordingPresets.HIGH_QUALITY);
      await recording.prepareToRecordAsync();
      recording.record();
      active = recording;
      registry.register('audioRecorder', forceStop);
    },

    async getLevel(): Promise<number> {
      if (active) throw new Error('Registrazione in corso');
      if (!meter) {
        const attempt = starting ?? (starting = startMeter());
        try { await attempt; } finally { if (starting === attempt) starting = null; }
      }
      // Il microfono misura decibel sotto il massimo (-160…0): spostati a una scala leggibile.
      return Math.round(Math.max(0, Math.min(100, (meter?.getStatus().metering ?? -100) + 100)));
    },

    async stop(): Promise<{ uri: string; durationMs?: number } | null> {
      if (!active) return null;
      const rec = active;
      active = null;
      registry.unregister('audioRecorder');
      try {
        await rec.stop();
        const status = rec.getStatus();
        const uri = status.url ?? rec.uri;
        const durationMs = status.durationMillis;
        if (!uri) return null;
        return { uri, durationMs };
      } finally {
        await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      }
    },
  };
}
