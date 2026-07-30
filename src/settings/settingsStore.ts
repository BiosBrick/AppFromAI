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

type LegacySettings = Omit<AppSettings, 'provider'> & {
  provider?: 'ollama' | 'openai' | 'llm' | 'claude';
  claudeBaseUrl?: string;
  claudeApiKey?: string;
  claudeModel?: string;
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
      const legacy = JSON.parse(raw) as LegacySettings;
      // Migrate legacy claude provider to generic llm provider
      let providerStr = legacy.provider ?? 'ollama';
      if (providerStr === 'claude') providerStr = 'llm';
      if (!['ollama', 'openai', 'llm'].includes(providerStr)) providerStr = 'ollama';
      const provider = providerStr as AppSettings['provider'];
      // Migrate legacy claude fields to llm fields
      const llmBaseUrl = legacy.llmBaseUrl || legacy.claudeBaseUrl || defaultSettings().llmBaseUrl;
      const llmApiKey = legacy.llmApiKey || legacy.claudeApiKey || '';
      const llmModel = legacy.llmModel || legacy.claudeModel || defaultSettings().llmModel;
      return {
        provider,
        ollamaUrl: legacy.ollamaUrl ?? defaultSettings().ollamaUrl,
        ollamaModel: legacy.ollamaModel ?? defaultSettings().ollamaModel,
        openaiUrl: legacy.openaiUrl ?? '',
        openaiKey: legacy.openaiKey ?? '',
        openaiModel: legacy.openaiModel ?? defaultSettings().openaiModel,
        llmBaseUrl,
        llmApiKey,
        llmModel,
        language: legacy.language ?? '',
      };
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
