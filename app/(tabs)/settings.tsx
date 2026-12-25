import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSettings } from '../../src/settings/SettingsContext';
import { useI18n } from '../../src/i18n/useI18n';
import { LANGUAGES, type Language } from '../../src/i18n/translations';
import { isProviderReady } from '../../src/ai/providers';
import { C as theme } from '../../src/ui/theme';

const C = { ...theme, overlay: 'rgba(3,5,10,0.68)' };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={s.sectionTitle}>{title}</Text>
      <View style={s.sectionBox}>{children}</View>
    </View>
  );
}

function NavRow({
  label,
  hint,
  active,
  last,
  onPress,
}: {
  label: string;
  hint?: string;
  active?: boolean;
  last?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable style={[s.row, !last && s.rowDivider]} onPress={onPress}>
      <View style={s.rowLabels}>
        <Text style={s.rowLabel}>{label}</Text>
        {hint ? <Text style={s.rowHint}>{hint}</Text> : null}
      </View>
      <View style={s.rowRight}>
        {active ? (
          <View style={s.activeDot} />
        ) : null}
        <Ionicons name="chevron-forward" size={16} color={C.muted} />
      </View>
    </Pressable>
  );
}

export default function SettingsScreen() {
  const { settings, updateSettings } = useSettings();
  const { t, x } = useI18n();
  const router = useRouter();
  const [langModal, setLangModal] = useState(false);

  const currentLang = settings.language || '';
  const currentLangObj = LANGUAGES.find((l) => l.code === currentLang);
  const langLabel = currentLangObj
    ? `${currentLangObj.flag}  ${currentLangObj.label}`
    : `🌐  ${t.langAuto}`;

  const providerHint = (p: 'ollama' | 'openai' | 'claude') =>
    isProviderReady({ ...settings, provider: p })
      ? { ollama: settings.ollamaModel, openai: settings.openaiModel, claude: settings.claudeModel }[p]
      : x.notSet;

  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
      <View style={s.header}>
        <Text style={s.h1}>{t.settingsTitle}</Text>
      </View>

      <ScrollView
        contentContainerStyle={[s.scroll, s.scrollTablet]}
        showsVerticalScrollIndicator={false}
      >

        {/* ── Language ── */}
        <Section title={t.sectionLanguage}>
          <Pressable style={s.row} onPress={() => setLangModal(true)}>
            <Text style={s.rowLabel}>{langLabel}</Text>
            <Ionicons name="chevron-forward" size={16} color={C.muted} />
          </Pressable>
        </Section>

        {/* ── Provider ── */}
        <Section title={t.sectionProvider}>
          <NavRow
            label="Ollama"
            hint={providerHint('ollama')}
            active={settings.provider === 'ollama'}
            onPress={() => router.push('/settings/ollama')}
          />
          <NavRow
            label="OpenAI"
            hint={providerHint('openai')}
            active={settings.provider === 'openai'}
            onPress={() => router.push('/settings/openai')}
          />
          <NavRow
            label="Claude"
            hint={providerHint('claude')}
            active={settings.provider === 'claude'}
            last
            onPress={() => router.push('/settings/claude')}
          />
        </Section>

        {/* ── Info ── */}
        <Section title={t.sectionInfo}>
          <View style={s.row}>
            <Text style={s.rowLabel}>{t.appVersionLabel}</Text>
            <Text style={s.valueText}>1.0.0</Text>
          </View>
        </Section>

        <View style={s.notice}>
          <Ionicons name="shield-checkmark-outline" size={16} color={C.faint} />
          <Text style={s.noticeText}>{t.securityNotice}</Text>
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>

      {/* ── Language picker modal ── */}
      <Modal
        visible={langModal}
        transparent
        animationType="fade"
        onRequestClose={() => setLangModal(false)}
      >
        <Pressable style={s.modalOverlay} onPress={() => setLangModal(false)}>
          <Pressable style={s.modalSheet} onPress={(e) => e.stopPropagation()}>
            <Text style={s.modalTitle}>{t.sectionLanguage}</Text>

            {/* Auto */}
            <Pressable
              style={[s.langRow, currentLang === '' && s.langRowActive]}
              onPress={() => { updateSettings({ language: '' }); setLangModal(false); }}
            >
              <Text style={s.langRowText}>🌐  {t.langAuto}</Text>
              {currentLang === '' && <Ionicons name="checkmark" size={18} color={C.primary} />}
            </Pressable>

            {LANGUAGES.map((lang) => (
              <Pressable
                key={lang.code}
                style={[s.langRow, currentLang === lang.code && s.langRowActive]}
                onPress={() => { updateSettings({ language: lang.code as Language }); setLangModal(false); }}
              >
                <Text style={s.langRowText}>{lang.flag}  {lang.label}</Text>
                {currentLang === lang.code && <Ionicons name="checkmark" size={18} color={C.primary} />}
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
  },
  h1: { fontSize: 30, fontWeight: '800', color: C.text },

  scroll: { padding: 16, gap: 20, paddingBottom: 32 },
  scrollTablet: { maxWidth: 560, width: '100%', alignSelf: 'center' },

  section: { gap: 7 },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: C.muted,
    paddingHorizontal: 4,
  },
  sectionBox: {
    backgroundColor: C.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
  },
  rowLabels: { flex: 1, gap: 2 },
  rowLabel: { color: C.text, fontSize: 16, fontWeight: '500' },
  rowHint: { color: C.muted, fontSize: 14, lineHeight: 19 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: C.success,
  },
  valueText: { color: C.muted, fontSize: 14 },

  notice: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'flex-start',
  },
  noticeText: { flex: 1, color: C.muted, fontSize: 14, lineHeight: 20 },

  /* Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: C.overlay,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: C.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 36,
    borderWidth: 1,
    borderColor: C.border,
    gap: 4,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: C.text,
    marginBottom: 8,
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderRadius: 10,
  },
  langRowActive: { backgroundColor: C.primary + '18' },
  langRowText: { fontSize: 16, color: C.text },
});
