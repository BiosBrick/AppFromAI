import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { isProviderReady, listProviderModels } from '../ai/providers';
import { AiError } from '../ai/transport';
import { useI18n } from '../i18n/useI18n';
import { useSettings } from '../settings/SettingsContext';
import type { AppSettings, RemoteProvider } from '../settings/settingsStore';
import { BackToSettings } from './BackToSettings';
import { Button, Chip, inputStyle } from '../ui/kit';
import { C, R } from '../ui/theme';

type TextKey = Exclude<keyof AppSettings, 'provider' | 'language' | 'phoneModel' | 'lastRemote'>;

type Config = {
  name: string;
  url: TextKey;
  urlPlaceholder: string;
  key?: TextKey;
  keyPlaceholder?: string;
  keyPage?: string;
  model: TextKey;
  suggestions: string[];
};

export const PROVIDERS: Record<RemoteProvider, Config> = {
  claude: {
    name: 'Claude', url: 'claudeBaseUrl', urlPlaceholder: 'https://api.anthropic.com/v1',
    key: 'claudeApiKey', keyPlaceholder: 'sk-ant-…', keyPage: 'https://platform.claude.com/settings/keys',
    model: 'claudeModel', suggestions: ['claude-sonnet-5-6', 'claude-opus-5-6', 'claude-haiku-5-5'],
  },
  openai: {
    name: 'OpenAI', url: 'openaiUrl', urlPlaceholder: 'https://api.openai.com/v1',
    key: 'openaiKey', keyPlaceholder: 'sk-…', keyPage: 'https://platform.openai.com/api-keys',
    model: 'openaiModel', suggestions: [],
  },
  ollama: { name: 'Ollama', url: 'ollamaUrl', urlPlaceholder: 'http://192.168.1.20:11434', model: 'ollamaModel', suggestions: [] },
};

type Result = { ok: boolean; text: string } | null;

export function ProviderForm({ provider }: { provider: RemoteProvider }) {
  const { settings, updateSettings } = useSettings();
  const { x } = useI18n();
  const router = useRouter();
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const [models, setModels] = useState<string[]>([]);
  const cfg = PROVIDERS[provider];
  const usable = isProviderReady({ ...settings, provider });
  const active = settings.provider === provider && usable;
  const choices = models.length > 0 ? models : cfg.suggestions;

  const set = (key: TextKey, value: string) => {
    setResult(null);
    updateSettings({ [key]: value });
  };

  const test = async () => {
    setTesting(true);
    setResult(null);
    try {
      const found = await listProviderModels({ ...settings, provider });
      if (provider === 'ollama') updateSettings({ ollamaChecked: settings.ollamaUrl });
      setModels(found.slice(0, 60));
      const known = found.length === 0 || found.some((m) => m === settings[cfg.model] || m.startsWith(`${settings[cfg.model]}-20`) || m === `${settings[cfg.model]}:latest`);
      setResult(known ? { ok: true, text: x.testOk(found.length) } : { ok: false, text: x.modelMissing });
    } catch (e) {
      setResult({ ok: false, text: x.errors[e instanceof AiError ? e.code : 'network'] });
    } finally {
      setTesting(false);
    }
  };

  const field = (key: TextKey, label: string, extra: TextInputProps) => (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label} value={settings[key]} onChangeText={(v) => set(key, v)} autoCapitalize="none" autoCorrect={false}
        placeholderTextColor={C.faint} style={[inputStyle, { backgroundColor: C.surface }]} {...extra}
      />
    </View>
  );

  // Col modello sul telefono attivo le altre AI non si usano: prima si cambia la scelta nelle impostazioni.
  if (settings.provider === 'phone') return <BackToSettings />;

  const urlHint = provider === 'ollama' ? x.ollamaUrlHint : provider === 'openai' ? x.openAiUrlHint : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        {cfg.key ? (
          <View style={{ gap: 8 }}>
            {field(cfg.key, x.key, { placeholder: cfg.keyPlaceholder, secureTextEntry: true })}
            <Text style={s.hint}>{x.keyNote}</Text>
            {cfg.keyPage ? <Button label={x.getKey} icon="open-outline" kind="plain" style={s.link} onPress={() => void Linking.openURL(cfg.keyPage!)} /> : null}
          </View>
        ) : null}

        <View style={{ gap: 8 }}>
          {field(cfg.url, x.url, { placeholder: cfg.urlPlaceholder, keyboardType: 'url' })}
          {urlHint ? <Text style={s.hint}>{urlHint}</Text> : null}
        </View>

        <View style={{ gap: 12 }}>
          {field(cfg.model, x.model, {})}
          {choices.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityLabel={x.pickModel}>
              {choices.map((m) => <Chip key={m} label={m} on={settings[cfg.model] === m} onPress={() => set(cfg.model, m)} />)}
            </View>
          ) : null}
        </View>

        {result ? (
          <View style={[s.result, { backgroundColor: result.ok ? C.successSoft : C.errorSoft }]} accessibilityLiveRegion="polite">
            <Ionicons name={result.ok ? 'checkmark-circle' : 'alert-circle'} size={20} color={result.ok ? C.success : C.error} />
            <Text style={{ flex: 1, color: C.text, fontSize: 15, lineHeight: 21 }}>{result.text}</Text>
          </View>
        ) : null}

        <View style={{ gap: 10 }}>
          <Button label={testing ? x.testing : x.test} busy={testing} kind="secondary" onPress={() => void test()} />
          {active ? (
            <View style={s.active}>
              <Ionicons name="checkmark-circle" size={20} color={C.success} />
              <Text style={{ color: C.success, fontSize: 16, fontWeight: '600' }}>{x.active}</Text>
            </View>
          ) : (
            <Button label={x.use(cfg.name)} disabled={!usable} onPress={() => { updateSettings({ provider }); if (router.canGoBack()) router.back(); else router.replace('/(tabs)/settings'); }} />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  scroll: { padding: 20, gap: 26, paddingBottom: 40, width: '100%', maxWidth: 600, alignSelf: 'center' },
  label: { color: C.text, fontSize: 15, fontWeight: '600' },
  hint: { color: C.muted, fontSize: 14, lineHeight: 20 },
  link: { alignSelf: 'flex-start', paddingHorizontal: 0, minHeight: 44 },
  result: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: R.md },
  active: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 50 },
});
