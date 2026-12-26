import { useCallback, useMemo, useState } from 'react';
import { Alert, Animated, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { Proposal } from '../../src/ai/proposal';
import { isPhoneModel, PHONE_MODELS } from '../../src/ai/phone';
import { ErrorCard } from '../../src/generation/ErrorCard';
import { GenerationScreen } from '../../src/generation/GenerationScreen';
import { ProposalScreen } from '../../src/generation/ProposalScreen';
import { useGeneration } from '../../src/generation/useGeneration';
import { useI18n } from '../../src/i18n/useI18n';
import { listModules, saveModule } from '../../src/modules/moduleStore';
import { useAiStatus } from '../../src/settings/useAiStatus';
import { useSettings } from '../../src/settings/SettingsContext';
import { TEMPLATES, buildTemplate, type AppTemplate } from '../../src/templates';
import { safeIcon } from '../../src/ui/AppIcon';
import { Button, Chip } from '../../src/ui/kit';
import { Press, Stage, useReducedMotion, useTopShade } from '../../src/ui/motion';
import { Poster } from '../../src/ui/Poster';
import { useTabSpace } from '../../src/ui/TabBar';
import { C, DISPLAY, R } from '../../src/ui/theme';
import { useTypedExample } from '../../src/ui/useTypedExample';
import { useDeviceLayout } from '../../src/utils/deviceLayout';

/** Un colore per ogni idea, nello stesso ordine di `ideaList`. */
const IDEA_COLORS = ['#e8380d', '#5a3dff', '#0b8a63', '#d4145a', '#b5179e', '#0a6fd6'];

export default function CreateScreen() {
  const { settings, ready } = useSettings();
  const { x, lang } = useI18n();
  const router = useRouter();
  const { isTablet, screenWidth } = useDeviceLayout();
  const big = Math.min(50, screenWidth * 0.125);
  const { propose, run, cancel, progress, error, clearError } = useGeneration();
  const [prompt, setPrompt] = useState('');
  /** Il dialogo prima di costruire: `null` quando è chiuso. */
  const [talk, setTalk] = useState<{ proposal: Proposal | null; busy: boolean } | null>(null);

  const [round, setRound] = useState(0);

  const model = { ollama: settings.ollamaModel, openai: settings.openaiModel, claude: settings.claudeModel, phone: isPhoneModel(settings.phoneModel) ? PHONE_MODELS[settings.phoneModel].name : '' }[settings.provider];
  const status = useAiStatus();
  const connected = status.kind === 'ready';

  const insets = useSafeAreaInsets();
  const tabSpace = useTabSpace();
  const top = useTopShade(insets.top);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(true);
  useFocusEffect(useCallback(() => { setVisible(true); return () => setVisible(false); }, []));
  const examples = useMemo(() => x.ideaList.map((i) => i.prompt), [x]);
  const typed = useTypedExample(examples, visible && !focused && !prompt && !talk && !progress, useReducedMotion());
  const chosen = examples.indexOf(prompt);

  const ask = async (before?: Proposal, change?: string) => {
    const request = prompt.trim();
    if (!request) return;
    // Senza questo, chiusa la proposta la tastiera ricompare sopra la creazione.
    Keyboard.dismiss();
    // Con una tastiera fisica, Esc su Android chiude la finestra senza dirlo a React: una finestra nuova si apre sempre.
    if (!before) setRound((n) => n + 1);
    setTalk({ proposal: before ?? null, busy: true });
    const proposal = await propose(request, before, change);
    if (proposal) return setTalk({ proposal, busy: false });
    if (proposal === null || before) return setTalk(before && proposal === undefined ? { proposal: before, busy: false } : null);
    // Un modello che non sa spiegarsi non blocca: si costruisce dalla richiesta.
    await create([]);
  };

  const create = async (points: string[]) => {
    const request = prompt.trim();
    setTalk(null);
    // iOS non apre una schermata mentre un'altra si sta chiudendo.
    await new Promise((resolve) => setTimeout(resolve, 400));
    const done = await run(request, undefined, points);
    if (!done) return;
    const saved = await saveModule(done.module, request);
    if (!saved.ok) return;
    setPrompt('');
    router.push(`/module/${saved.id}`);
    if (done.missing.length > 0) setTimeout(() => Alert.alert(x.proposal.unmet, done.missing.map((p) => `• ${p}`).join('\n')), 700);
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
    <View style={s.safe}>
      <ProposalScreen
        key={round}
        visible={talk !== null} proposal={talk?.proposal ?? null} busy={talk?.busy ?? false} request={prompt}
        onConfirm={(points) => void create(points)}
        onChange={(change, points) => talk?.proposal && void ask({ ...talk.proposal, points }, change)}
        onCancel={() => { cancel(); setTalk(null); }}
      />
      <GenerationScreen progress={progress} prompt={prompt} onCancel={cancel} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.ScrollView onScroll={top.onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingBottom: tabSpace }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Stage color={IDEA_COLORS[(chosen >= 0 ? chosen : typed.index) % IDEA_COLORS.length]} style={{ bottom: undefined, height: 660 }} />
          <View style={[s.content, { paddingTop: insets.top + 12 }, isTablet && s.tablet]}>
            <View style={s.top}>
              <Text style={s.brand}>AppFromAi 2.0</Text>
              {connected ? (
                <Press
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => router.push(settings.provider === 'phone' ? '/(tabs)/settings' : `/settings/${settings.provider}`)}
                  style={s.model}
                >
                  <View style={s.dot} />
                  <Text numberOfLines={1} style={s.modelText}>{model}</Text>
                </Press>
              ) : null}
            </View>

            <Text accessibilityRole="header" maxFontSizeMultiplier={1.15} style={[s.title, { fontSize: big, lineHeight: big * 1.05 }]}>{x.homeTitle}</Text>

            <View style={s.composer}>
              <TextInput
                accessibilityLabel={x.homeTitle}
                accessibilityHint={x.placeholder}
                style={s.input}
                multiline
                value={prompt}
                onChangeText={setPrompt}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                placeholder={focused ? x.placeholder : ''}
                placeholderTextColor="#62626f"
                selectionColor="#7a7a88"
              />
              {!prompt && !focused ? <Text pointerEvents="none" importantForAccessibility="no" accessibilityElementsHidden numberOfLines={4} style={s.example}>{typed.text}</Text> : null}
              <Press
                accessibilityRole="button" accessibilityState={{ disabled: !prompt.trim() }} disabled={!prompt.trim()}
                onPress={() => void ask()} style={[s.create, !prompt.trim() && s.createOff]}
              >
                <Ionicons name="sparkles" size={20} color={prompt.trim() ? '#ffffff' : '#62626f'} />
                <Text style={[s.createText, !prompt.trim() && { color: '#62626f' }]}>{x.create}</Text>
              </Press>
            </View>

            {error ? <ErrorCard error={error} onRetry={prompt.trim() ? () => void ask() : undefined} onClose={clearError} /> : null}

            {ready && !connected && !error ? (
              <View style={s.setup}>
                <View style={{ gap: 3 }}>
                  <Text style={s.setupTitle}>{settings.provider === 'phone' ? x.who.homePhone : x.setupTitle}</Text>
                  <Text style={s.setupBody}>{settings.provider === 'phone' || status.kind === 'other' ? status.text : x.setupBody}</Text>
                </View>
                <Button label={settings.provider === 'phone' ? x.openSettings : x.setupAction} onPress={() => router.push('/(tabs)/settings')} />
              </View>
            ) : null}

            <View style={{ gap: 14 }}>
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
                  return <Poster key={template.id} id={id} name={name} icon={icon} color={color} text={description} onPress={() => void openTemplate(template)} style={s.cell} />;
                })}
              </View>
            </View>
          </View>
        </Animated.ScrollView>
      </KeyboardAvoidingView>
      {top.shade}
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 20, gap: 28 },
  tablet: { maxWidth: 720, width: '100%', alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, minHeight: 36 },
  brand: { color: C.text, fontSize: 17, fontWeight: '900', letterSpacing: -0.4 },
  model: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, minHeight: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: 'rgba(10,10,13,0.45)' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.success },
  modelText: { color: C.text, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  title: { ...DISPLAY, letterSpacing: -2, marginTop: 14, marginBottom: -4 },
  composer: { backgroundColor: '#ffffff', borderRadius: R.lg + 4, padding: 10, gap: 6, boxShadow: '0 18px 44px rgba(0,0,0,0.38)' },
  input: { color: '#0a0a0d', fontSize: 19, lineHeight: 27, fontWeight: '500', minHeight: 134, maxHeight: 280, textAlignVertical: 'top', padding: 12 },
  example: { position: 'absolute', left: 22, right: 22, top: 22, color: '#62626f', fontSize: 19, lineHeight: 27, fontWeight: '500' },
  create: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 58, borderRadius: R.lg - 6, backgroundColor: '#0a0a0d' },
  createOff: { backgroundColor: '#ececf1' },
  createText: { color: '#ffffff', fontSize: 18, fontWeight: '800' },
  setup: { gap: 16, backgroundColor: 'rgba(10,10,13,0.5)', borderRadius: R.lg, padding: 20 },
  setupTitle: { color: C.text, fontSize: 19, lineHeight: 24, fontWeight: '800' },
  setupBody: { color: '#d9d9e2', fontSize: 15, lineHeight: 21 },
  section: { ...DISPLAY, fontSize: 26, lineHeight: 30, letterSpacing: -0.8 },
  hint: { color: C.muted, fontSize: 15, lineHeight: 21 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 },
  cell: { flexGrow: 1, flexBasis: '45%' },
});
