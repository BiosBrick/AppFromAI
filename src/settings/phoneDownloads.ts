import { useEffect, useSyncExternalStore } from 'react';
import { PHONE_MODELS, type PhoneModelId } from '../ai/phone';
import { deletePhoneModel, downloadPhoneModel, phoneFile, phoneSupported, type PhoneDownload } from '../ai/phoneEngine';
import { AiError, type AiErrorCode } from '../ai/transport';

export type PhoneItem = { state: 'checking' | 'none' | 'part' | 'loading' | 'ready'; bytes: number; error?: AiErrorCode };
type Store = { supported?: boolean; items: Record<PhoneModelId, PhoneItem> };

/** Fuori dai componenti: uscendo dalle impostazioni lo scaricamento continua. */
let store: Store = { items: { e2b: { state: 'checking', bytes: 0 }, e4b: { state: 'checking', bytes: 0 } } };
const listeners = new Set<() => void>();
const running = new Map<PhoneModelId, PhoneDownload>();

const patch = (next: Partial<Store>) => { store = { ...store, ...next }; listeners.forEach((l) => l()); };
const setItem = (id: PhoneModelId, item: Partial<PhoneItem>) => patch({ items: { ...store.items, [id]: { ...store.items[id], error: undefined, ...item } } });
const refresh = async (id: PhoneModelId) => { if (!running.has(id)) setItem(id, await phoneFile(id)); };

export const phoneDownloads = {
  async start(id: PhoneModelId, onReady: () => void): Promise<void> {
    // Uno alla volta: insieme potrebbero riempire il telefono.
    if (running.size > 0) return;
    let shown = 0;
    setItem(id, { state: 'loading' });
    const job = downloadPhoneModel(id, (bytes) => {
      if (Date.now() - shown < 400) return;
      shown = Date.now();
      if (store.items[id].state === 'loading') setItem(id, { bytes });
    });
    running.set(id, job);
    try {
      const end = await job.done;
      running.delete(id);
      if (end === 'ready') { setItem(id, { state: 'ready', bytes: PHONE_MODELS[id].bytes }); onReady(); } else await refresh(id);
    } catch (e) {
      // Caduta la rete, si tiene il pezzo già arrivato.
      await job.pause().catch(() => undefined);
      running.delete(id);
      const file = await phoneFile(id).catch(() => ({ state: 'none' as const, bytes: 0 }));
      setItem(id, { ...file, error: e instanceof AiError ? e.code : 'phoneDownload' });
    }
  },
  pause: (id: PhoneModelId) => running.get(id)?.pause().catch(() => undefined),
  async remove(id: PhoneModelId) {
    await deletePhoneModel(id);
    await refresh(id);
  },
};

export function usePhoneModels(): Store {
  const value = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => store);
  useEffect(() => {
    void phoneSupported().then((supported) => patch({ supported }));
    void refresh('e2b').catch(() => undefined);
    void refresh('e4b').catch(() => undefined);
  }, []);
  return value;
}
