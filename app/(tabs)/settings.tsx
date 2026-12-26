import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { PhoneModels } from '../../src/components/PhoneModels';
import { PROVIDERS } from '../../src/components/ProviderForm';
import { REMOTES } from '../../src/settings/aiStatus';
import { usePhoneModels } from '../../src/settings/phoneDownloads';
import { useAiStatus } from '../../src/settings/useAiStatus';
import { useSettings } from '../../src/settings/SettingsContext';
import { chooseWhere } from '../../src/settings/settingsStore';
import type { IconName } from '../../src/ui/AppIcon';
import { useI18n } from '../../src/i18n/useI18n';
import { LANGUAGES, type Language } from '../../src/i18n/translations';
import { isProviderReady } from '../../src/ai/providers';
import { Sheet } from '../../src/ui/kit';
import { Press } from '../../src/ui/motion';
import { useTabSpace } from '../../src/ui/TabBar';
import { C, DISPLAY, R } from '../../src/ui/theme';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={s.sectionTitle}>{title}</Text>
      <View style={s.sectionBox}>{children}</View>
    </View>
  );
}

type Tone = 'use' | 'ready' | 'todo';

/** Una delle due scelte esclusive: telefono o AI esterna. */
function Choice({ icon, label, hint, on, disabled, onPress }: { icon: IconName; label: string; hint: string; on: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Press
      accessibilityRole="radio" accessibilityState={{ checked: on, disabled }} accessibilityLabel={`${label}. ${hint}`}
      disabled={disabled} onPress={onPress}
      style={[s.choice, on && s.choiceOn, disabled && { backgroundColor: 'transparent', borderColor: C.border }]}
    >
      <Ionicons name={icon} size={30} color={on ? C.onPrimary : C.text} />
      <View style={s.rowLabels}>
        <Text style={[s.choiceLabel, on && { color: C.onPrimary }, disabled && { color: C.muted }]}>{label}</Text>
        <Text style={[s.rowHint, on && { color: '#4b4b57' }]}>{hint}</Text>
      </View>
      <Ionicons name={disabled ? 'lock-closed' : on ? 'checkmark-circle' : 'ellipse-outline'} size={disabled ? 20 : 28} color={on ? C.onPrimary : C.faint} />
    </Press>
  );
}

function RemoteRow({ label, hint, status, tone, last, onPress }: { label: string; hint: string; status: string; tone: Tone; last?: boolean; onPress: () => void }) {
  const color = { use: C.success, ready: C.text, todo: C.muted }[tone];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}. ${hint}. ${status}`} style={({ pressed }) => [s.row, !last && s.rowDivider, pressed && { backgroundColor: C.raised }]} onPress={onPress}>
      <View style={s.rowLabels}>
        <Text style={s.rowLabel}>{label}</Text>
        <Text style={s.rowHint}>{hint}</Text>
      </View>
      <View style={s.rowRight}>
        {tone === 'use' ? <Ionicons name="checkmark-circle" size={18} color={C.success} /> : null}
        <Text style={[s.status, { color }]}>{status}</Text>
        <Ionicons name="chevron-forward" size={16} color={C.muted} />
      </View>
    </Pressable>
  );
}

export default function SettingsScreen() {
  const { settings, updateSettings } = useSettings();
  const { t, x } = useI18n();
  const router = useRouter();
  const tabSpace = useTabSpace();
  const [langModal, setLangModal] = useState(false);

  const currentLang = settings.language || '';
  const currentLangObj = LANGUAGES.find((l) => l.code === currentLang);
  const langLabel = currentLangObj
    ? `${currentLangObj.flag}  ${currentLangObj.label}`
    : `🌐  ${t.langAuto}`;

  const { supported } = usePhoneModels();
  const w = x.who;
  const onPhone = settings.provider === 'phone';
  const status = useAiStatus();
  const ready = status.kind === 'ready';

  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={[s.scroll, s.scrollTablet, { paddingBottom: tabSpace }]}
        showsVerticalScrollIndicator={false}
      >
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.15} style={s.h1}>{t.settingsTitle}</Text>

        {/* ── Chi crea le app ── */}
        <View style={s.section}>
          <Text accessibilityRole="header" style={s.question}>{w.question}</Text>
          <View accessibilityLiveRegion="polite" style={[s.summary, { backgroundColor: ready ? C.successSoft : C.primarySoft }]}>
            <Ionicons name={ready ? 'checkmark-circle' : 'alert-circle'} size={20} color={ready ? C.success : C.warning} />
            <Text style={s.summaryText}>{status.text}</Text>
          </View>
          <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
            <Choice
              icon="phone-portrait-outline" label={w.phone} hint={supported === false ? `${w.notAvailable}. ${x.errors.phoneEngine}` : w.phoneHint}
              on={onPhone} disabled={supported === false && !onPhone} onPress={() => updateSettings(chooseWhere(settings, 'phone'))}
            />
            <Choice icon="cloud-outline" label={w.remote} hint={w.remoteHint} on={!onPhone} onPress={() => updateSettings(chooseWhere(settings, 'remote'))} />
          </View>
          {onPhone ? <Text style={[s.rowHint, { paddingHorizontal: 4 }]}>{w.onlyPhone}</Text> : null}
        </View>

        {onPhone ? (
          <View style={s.section}>
            <Text style={s.sectionTitle}>{w.pickModel}</Text>
            <PhoneModels />
          </View>
        ) : (
          <Section title={w.pickRemote}>
            {REMOTES.map((id, i) => {
              const set = isProviderReady({ ...settings, provider: id });
              const tone: Tone = !set ? 'todo' : settings.provider === id ? 'use' : 'ready';
              return (
                <RemoteRow
                  key={id} label={PROVIDERS[id].name} hint={w.about[id]} tone={tone} status={{ use: w.inUse, ready: w.ready, todo: w.todo }[tone]}
                  last={i === REMOTES.length - 1} onPress={() => router.push(`/settings/${id}`)}
                />
              );
            })}
          </Section>
        )}

        {/* ── Language ── */}
        <Section title={t.sectionLanguage}>
          <Pressable accessibilityRole="button" style={s.row} onPress={() => setLangModal(true)}>
            <Text style={s.rowLabel}>{langLabel}</Text>
            <Ionicons name="chevron-forward" size={16} color={C.muted} />
          </Pressable>
        </Section>

        {/* ── Info ── */}
        <Section title={t.sectionInfo}>
          <View style={s.row}>
            <Text style={s.rowLabel}>{t.appVersionLabel}</Text>
            <Text style={s.valueText}>{Constants.expoConfig?.version ?? "2.0.1"}</Text>
          </View>
        </Section>

        <View style={s.notice}>
          <Ionicons name="shield-checkmark-outline" size={16} color={C.faint} />
          <Text style={s.noticeText}>{t.securityNotice}</Text>
        </View>

      </ScrollView>

      <Sheet visible={langModal} title={t.sectionLanguage} onClose={() => setLangModal(false)}>
        <View accessibilityRole="radiogroup">
          {[{ code: '' as Language | '', name: `🌐  ${t.langAuto}` }, ...LANGUAGES.map((l) => ({ code: l.code as Language, name: `${l.flag}  ${l.label}` }))].map(({ code, name }) => (
            <Pressable
              key={code} accessibilityRole="radio" accessibilityState={{ checked: currentLang === code }}
              style={({ pressed }) => [s.langRow, (pressed || currentLang === code) && { backgroundColor: C.raised }]}
              onPress={() => { updateSettings({ language: code }); setLangModal(false); }}
            >
              <Text style={s.langRowText}>{name}</Text>
              {currentLang === code ? <Ionicons name="checkmark" size={22} color={C.text} /> : null}
            </Pressable>
          ))}
        </View>
      </Sheet>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  h1: { ...DISPLAY, fontSize: 40, lineHeight: 44, letterSpacing: -1.6 },
  scroll: { paddingHorizontal: 20, paddingTop: 12, gap: 32 },
  scrollTablet: { maxWidth: 600, width: '100%', alignSelf: 'center' },

  section: { gap: 14 },
  question: { color: C.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderRadius: R.md },
  summaryText: { flex: 1, color: C.text, fontSize: 16, lineHeight: 22, fontWeight: '600' },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 20, borderRadius: R.lg, borderWidth: 1, borderColor: 'transparent', backgroundColor: C.surface },
  choiceOn: { backgroundColor: C.primary },
  choiceLabel: { color: C.text, fontSize: 19, fontWeight: '800', letterSpacing: -0.4 },
  status: { fontSize: 14, fontWeight: '700' },
  sectionTitle: { color: C.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  sectionBox: { backgroundColor: C.surface, borderRadius: R.lg, overflow: 'hidden' },

  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 17, gap: 12 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: C.border },
  rowLabels: { flex: 1, gap: 3 },
  rowLabel: { color: C.text, fontSize: 17, fontWeight: '700' },
  rowHint: { color: C.muted, fontSize: 15, lineHeight: 20 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  valueText: { color: C.muted, fontSize: 16 },

  notice: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  noticeText: { flex: 1, color: C.muted, fontSize: 14, lineHeight: 20 },

  langRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56, paddingHorizontal: 14, borderRadius: R.md },
  langRowText: { fontSize: 18, fontWeight: '600', color: C.text },
});
