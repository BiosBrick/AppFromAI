import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDefaultOllamaBaseUrl, getDefaultOllamaModel } from '../config';

const KEY = 'afi:settings:v1';

export const DEFAULT_CLAUDE_MODEL = 'claude-sonnet-5-6';

/** Modelli ritirati da Anthropic: chi li aveva salvati riceverebbe solo errori 404. */
const RETIRED_CLAUDE_MODELS = /^claude-(3|sonnet-4-(0|2025)|opus-4-(0|1|2025))/;

export type AppSettings = {
  provider: 'ollama' | 'openai' | 'claude';
  ollamaUrl: string;
  ollamaModel: string;
  openaiUrl: string;
  openaiKey: string;
  openaiModel: string;
  claudeBaseUrl: string;
  claudeApiKey: string;
  claudeModel: string;
  /** '' = auto-detect from system locale */
  language: string;
};

export function defaultSettings(): AppSettings {
  return {
    provider: 'ollama',
    ollamaUrl: getDefaultOllamaBaseUrl(),
    ollamaModel: getDefaultOllamaModel(),
    openaiUrl: 'https://api.openai.com/v1',
    openaiKey: '',
    openaiModel: 'gpt-4o-mini',
    claudeBaseUrl: 'https://api.anthropic.com/v1',
    claudeApiKey: '',
    claudeModel: DEFAULT_CLAUDE_MODEL,
    language: '',
  };
}

export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const loaded = { ...defaultSettings(), ...(JSON.parse(raw) as Partial<AppSettings>) };
      // Se il provider salvato è uno rimosso, resetta a ollama
      if (!['ollama', 'openai', 'claude'].includes(loaded.provider)) {
        loaded.provider = 'ollama';
      }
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
