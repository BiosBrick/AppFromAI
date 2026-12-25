import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { isProviderReady } from '../../src/ai/providers';
import { ErrorCard } from '../../src/generation/ErrorCard';
import { GenerationScreen } from '../../src/generation/GenerationScreen';
import { useGeneration } from '../../src/generation/useGeneration';
import { useI18n } from '../../src/i18n/useI18n';
import { listModules, saveModule } from '../../src/modules/moduleStore';
import { useSettings } from '../../src/settings/SettingsContext';
import { TEMPLATES, buildTemplate, type AppTemplate } from '../../src/templates';
import { AppIcon, safeIcon } from '../../src/ui/AppIcon';
import { Button, Chip } from '../../src/ui/kit';
import { C, R } from '../../src/ui/theme';
import { useDeviceLayout } from '../../src/utils/deviceLayout';

export default function CreateScreen() {
  const { settings, ready } = useSettings();
  const { x, lang } = useI18n();
  const router = useRouter();
  const { isTablet } = useDeviceLayout();
  const { run, cancel, progress, error, clearError } = useGeneration();
  const [prompt, setPrompt] = useState('');

  const model = { ollama: settings.ollamaModel, openai: settings.openaiModel, claude: settings.claudeModel }[settings.provider];
  const connected = isProviderReady(settings);

  const create = async () => {
    const request = prompt.trim();
    if (!request) return;
    const module = await run(request);
    if (!module) return;
    const saved = await saveModule(module, request);
    if (!saved.ok) return;
    setPrompt('');
    router.push(`/module/${saved.id}`);
  };

  const openTemplate = async (template: AppTemplate) => {
    const { module } = buildTemplate(template, lang);
    const existing = (await listModules()).find((m) => m.manifest.id === module.manifest.id);
    if (existing) {
      router.push(`/module/${existing.id}`);
      return;
    }
    const saved = await saveModule(module);
    if (saved.ok) router.push(`/module/${saved.id}`);
  };

  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
      <GenerationScreen progress={progress} prompt={prompt} onCancel={cancel} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[s.scroll, isTablet && s.tablet]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={s.top}>
            <Text style={s.brand}>AppFromAI</Text>
            {connected ? (
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => router.push(`/settings/${settings.provider}`)}
                style={s.model}
              >
                <Text numberOfLines={1} style={s.modelText}>{model}</Text>
                <Ionicons name="chevron-forward" size={14} color={C.muted} />
              </Pressable>
            ) : null}
          </View>

          <Text accessibilityRole="header" style={s.title}>{x.homeTitle}</Text>

          <View style={s.composer}>
            <TextInput
              accessibilityLabel={x.homeTitle}
              style={s.input}
              multiline
              value={prompt}
              onChangeText={setPrompt}
              placeholder={x.placeholder}
              placeholderTextColor={C.faint}
            />
            <Button label={x.create} icon="sparkles" disabled={!prompt.trim()} onPress={() => void create()} />
          </View>

          {error ? <ErrorCard error={error} onRetry={prompt.trim() ? () => void create() : undefined} onClose={clearError} /> : null}

          {ready && !connected && !error ? (
            <View style={s.setup}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={s.setupTitle}>{x.setupTitle}</Text>
                <Text style={s.setupBody}>{x.setupBody}</Text>
              </View>
              <Button label={x.setupAction} kind="secondary" onPress={() => router.push('/(tabs)/settings')} />
            </View>
          ) : null}

          <View style={{ gap: 12 }}>
            <Text accessibilityRole="header" style={s.section}>{x.ideas}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
              {x.ideaList.map((idea) => (
                <Chip key={idea.label} label={idea.label} icon={safeIcon(idea.icon)} on={prompt === idea.prompt} onPress={() => setPrompt(idea.prompt)} />
              ))}
            </ScrollView>
          </View>

          <View style={{ gap: 6 }}>
            <Text accessibilityRole="header" style={s.section}>{x.ready}</Text>
            <Text style={s.hint}>{x.readyHint}</Text>
            <View style={s.grid}>
              {TEMPLATES.map((template) => {
                const { description, module } = buildTemplate(template, lang);
                const { id, name, icon, color } = module.manifest;
                return (
                  <Pressable
                    key={template.id}
                    accessibilityRole="button"
                    onPress={() => void openTemplate(template)}
                    style={({ pressed }) => [s.card, pressed && { backgroundColor: C.raised }]}
                  >
                    <AppIcon id={id} icon={icon} color={color} size={48} />
                    <View style={{ gap: 3 }}>
                      <Text style={s.cardName}>{name}</Text>
                      <Text style={s.cardText}>{description}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, paddingTop: 10, paddingBottom: 36, gap: 24 },
  tablet: { maxWidth: 680, width: '100%', alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, minHeight: 32 },
  brand: { color: C.muted, fontSize: 16, fontWeight: '700' },
  model: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  modelText: { color: C.muted, fontSize: 14, flexShrink: 1 },
  title: { color: C.text, fontSize: 34, lineHeight: 40, fontWeight: '800', marginBottom: -6 },
  composer: { backgroundColor: C.surface, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, padding: 12, gap: 8 },
  input: { color: C.text, fontSize: 17, lineHeight: 25, minHeight: 112, maxHeight: 260, textAlignVertical: 'top', padding: 8 },
  setup: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.primarySoft, borderRadius: R.md, padding: 16 },
  setupTitle: { color: C.text, fontSize: 16, lineHeight: 21, fontWeight: '700' },
  setupBody: { color: '#b9b2e8', fontSize: 14, lineHeight: 19 },
  section: { color: C.text, fontSize: 19, fontWeight: '700' },
  hint: { color: C.muted, fontSize: 14, lineHeight: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  card: { flexGrow: 1, flexBasis: '45%', backgroundColor: C.surface, borderRadius: 20, padding: 16, gap: 14 },
  cardName: { color: C.text, fontSize: 16, fontWeight: '700' },
  cardText: { color: C.muted, fontSize: 14, lineHeight: 19 },
});
