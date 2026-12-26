import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDefaultOllamaBaseUrl, getDefaultOllamaModel } from '../config';

const KEY = 'afi:settings:v1';

export const DEFAULT_CLAUDE_MODEL = 'claude-sonnet-5-6';

/** Modelli ritirati da Anthropic: chi li aveva salvati riceverebbe solo errori 404. */
const RETIRED_CLAUDE_MODELS = /^claude-(3|sonnet-4-(0|2025)|opus-4-(0|1|2025))/;

/** Le AI che non girano sul telefono. */
export type RemoteProvider = 'ollama' | 'openai' | 'claude';

export type AppSettings = {
  provider: RemoteProvider | 'phone';
  ollamaUrl: string;
  ollamaModel: string;
  /** Indirizzo che ha già risposto alla prova: vale anche "localhost", che di solito sul telefono non funziona. */
  ollamaChecked: string;
  openaiUrl: string;
  openaiKey: string;
  openaiModel: string;
  claudeBaseUrl: string;
  claudeApiKey: string;
  claudeModel: string;
  /** Modello scaricato sul telefono; '' = nessuno. */
  phoneModel: '' | 'e2b' | 'e4b';
  /** L'AI esterna a cui tornare quando si smette di usare il telefono. */
  lastRemote: RemoteProvider;
  /** '' = auto-detect from system locale */
  language: string;
};

export function defaultSettings(): AppSettings {
  return {
    provider: 'ollama',
    ollamaUrl: getDefaultOllamaBaseUrl(),
    ollamaModel: getDefaultOllamaModel(),
    ollamaChecked: '',
    openaiUrl: 'https://api.openai.com/v1',
    openaiKey: '',
    openaiModel: 'gpt-4o-mini',
    claudeBaseUrl: 'https://api.anthropic.com/v1',
    claudeApiKey: '',
    claudeModel: DEFAULT_CLAUDE_MODEL,
    phoneModel: '',
    lastRemote: 'ollama',
    language: '',
  };
}

/** Telefono e AI esterne si escludono: passare all'uno spegne l'altra, che resta configurata. */
export function chooseWhere(s: AppSettings, where: 'phone' | 'remote'): Partial<AppSettings> {
  if (where === 'remote') return s.provider === 'phone' ? { provider: s.lastRemote } : {};
  return s.provider === 'phone' ? {} : { provider: 'phone', lastRemote: s.provider };
}

export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const loaded = { ...defaultSettings(), ...(JSON.parse(raw) as Partial<AppSettings>) };
      // Se il provider salvato è uno rimosso, resetta a ollama
      if (!['ollama', 'openai', 'claude', 'phone'].includes(loaded.provider)) {
        loaded.provider = 'ollama';
      }
      if (!['ollama', 'openai', 'claude'].includes(loaded.lastRemote)) loaded.lastRemote = 'ollama';
      if (RETIRED_CLAUDE_MODELS.test(loaded.claudeModel)) loaded.claudeModel = DEFAULT_CLAUDE_MODEL;
      if (!loaded.openaiUrl) loaded.openaiUrl = defaultSettings().openaiUrl;
      return loaded;
    }
  } catch {
    // ignore read errors
  }
  return defaultSettings();
}

export async function persistSettings(s: AppSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // ignore write errors
  }
}
