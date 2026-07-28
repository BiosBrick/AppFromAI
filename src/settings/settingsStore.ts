import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDefaultOllamaBaseUrl, getDefaultOllamaModel } from '../config';

const KEY = 'afi:settings:v1';

export type AppSettings = {
  provider: 'ollama' | 'openai' | 'llm';
  ollamaUrl: string;
  ollamaModel: string;
  openaiUrl: string;
  openaiKey: string;
  openaiModel: string;
  llmBaseUrl: string;
  llmApiKey: string;
  llmModel: string;
  /** '' = auto-detect from system locale */
  language: string;
};

export function defaultSettings(): AppSettings {
  return {
    provider: 'ollama',
    ollamaUrl: getDefaultOllamaBaseUrl(),
    ollamaModel: getDefaultOllamaModel(),
    openaiUrl: '',
    openaiKey: '',
    openaiModel: 'gpt-4o-mini',
    llmBaseUrl: 'https://api.anthropic.com/v1',
    llmApiKey: '',
    llmModel: 'claude-sonnet-4-20250514',
    language: '',
  };
}

export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const loaded = { ...defaultSettings(), ...(JSON.parse(raw) as Partial<AppSettings>) };
      // Migrate legacy claude provider to generic llm provider
      if (loaded.provider === 'claude') loaded.provider = 'llm';
      if (!['ollama', 'openai', 'llm'].includes(loaded.provider)) {
        loaded.provider = 'ollama';
      }
      // Migrate legacy claude fields to llm fields
      if (loaded.claudeBaseUrl && !loaded.llmBaseUrl) {
        loaded.llmBaseUrl = loaded.claudeBaseUrl;
        loaded.llmApiKey = loaded.claudeApiKey || '';
        loaded.llmModel = loaded.claudeModel || 'claude-sonnet-4-20250514';
      }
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
