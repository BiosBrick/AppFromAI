import { isPhoneModel, PHONE_MODELS, type PhoneModelId } from '../ai/phone';
import { isProviderReady } from '../ai/providers';
import type { AppSettings, RemoteProvider } from './settingsStore';

export const REMOTES: RemoteProvider[] = ['ollama', 'openai', 'claude'];
export const REMOTE_NAMES: Record<RemoteProvider, string> = { ollama: 'Ollama', openai: 'OpenAI', claude: 'Claude' };

type PhoneState = { supported?: boolean; items: Record<PhoneModelId, { state: 'checking' | 'none' | 'part' | 'loading' | 'ready'; bytes: number }> };

export type AiStatus =
  | { kind: 'ready'; name: string }
  | { kind: 'unsupported' | 'missing' | 'setup' }
  | { kind: 'loading'; name: string; percent: number }
  | { kind: 'paused' | 'choose' | 'other'; name: string };

/** Chi crea le app adesso, o l'unica cosa che manca perché qualcuno possa farlo. */
export function aiStatus(s: AppSettings, phone: PhoneState): AiStatus {
  if (s.provider !== 'phone') {
    if (isProviderReady(s)) return { kind: 'ready', name: REMOTE_NAMES[s.provider] };
    const other = REMOTES.find((id) => id !== s.provider && isProviderReady({ ...s, provider: id }));
    return other ? { kind: 'other', name: REMOTE_NAMES[other] } : { kind: 'setup' };
  }
  if (phone.supported === false) return { kind: 'unsupported' };
  const ids = Object.keys(PHONE_MODELS) as PhoneModelId[];
  const chosen = isPhoneModel(s.phoneModel) ? s.phoneModel : undefined;
  // Mentre si guarda sul disco vale la scelta salvata: niente avvisi che lampeggiano.
  if (chosen && ['ready', 'checking'].includes(phone.items[chosen].state)) return { kind: 'ready', name: PHONE_MODELS[chosen].name };
  const loading = ids.find((id) => phone.items[id].state === 'loading');
  if (loading) return { kind: 'loading', name: PHONE_MODELS[loading].name, percent: Math.floor((phone.items[loading].bytes / PHONE_MODELS[loading].bytes) * 100) };
  const ready = ids.find((id) => phone.items[id].state === 'ready');
  if (ready) return { kind: 'choose', name: PHONE_MODELS[ready].name };
  const paused = ids.find((id) => phone.items[id].state === 'part');
  return paused ? { kind: 'paused', name: PHONE_MODELS[paused].name } : { kind: 'missing' };
}
