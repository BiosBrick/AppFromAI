import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { listModules } from '../../src/modules/moduleStore';
import { useI18n } from '../../src/i18n/useI18n';
import { useSettings } from '../../src/settings/SettingsContext';

const C = {
  bg: '#07101f', surface: '#111d30', border: '#1e3352', primary: '#6366f1',
  text: '#e2eaf6', muted: '#6a87ae', success: '#34d399', warning: '#fbbf24', faint: '#2d4464',
};

const stages = [
  ['requirements', 'Requirements analysis', 'AI Architecture'],
  ['code', 'Source generation', 'Coding Agent'],
  ['test', 'Automated testing', 'Testing Agent'],
  ['security', 'Security review', 'Security Agent'],
  ['build', 'Android build', 'Build pipeline'],
] as const;

export default function DashboardScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { settings } = useSettings();
  const [projectCount, setProjectCount] = useState(0);

  const load = useCallback(async () => setProjectCount((await listModules()).length), []);
  useEffect(() => { void load(); }, [load]);

  const isArabic = settings.language === 'ar';
  const direction = isArabic ? 'rtl' : 'ltr';

  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={[s.header, { direction }]}>
          <View>
            <Text style={s.eyebrow}>UNIVERSAL AI APP BUILDER</Text>
            <Text style={s.title}>{isArabic ? 'مساحة التطوير' : 'Development workspace'}</Text>
            <Text style={s.subtitle}>{isArabic ? 'حوّل فكرتك إلى تطبيق أندرويد حقيقي' : 'Turn an idea into a real Android application'}</Text>
          </View>
          <View style={s.privateBadge}><Ionicons name="lock-closed" size={13} color={C.success} /><Text style={s.privateText}>PRIVATE</Text></View>
        </View>

        <View style={s.hero}>
          <View style={s.heroIcon}><Ionicons name="sparkles" size={25} color="#fff" /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.heroTitle}>{isArabic ? 'ابدأ مشروعًا جديدًا' : 'Start a new project'}</Text>
            <Text style={s.heroText}>{isArabic ? 'اكتب وصف التطبيق وسيتولى الفريق الذكي تحليل المتطلبات وإنشاء الكود.' : 'Describe the app and the AI team will analyse requirements and generate the source code.'}</Text>
          </View>
          <Pressable style={s.primaryBtn} onPress={() => router.push('/(tabs)')}><Text style={s.primaryBtnText}>{isArabic ? 'إنشاء' : 'Create app'}</Text></Pressable>
        </View>

        <Text style={s.sectionTitle}>{isArabic ? 'حالة المشروع الحالي' : 'Current project status'}</Text>
        <View style={s.statusGrid}>
          <StatusCard icon="folder-open-outline" label={isArabic ? 'المشاريع' : 'Projects'} value={String(projectCount)} />
          <StatusCard icon="checkmark-circle-outline" label="Build status" value="NOT RUN" tone={C.warning} />
          <StatusCard icon="shield-checkmark-outline" label="Security" value="PENDING" tone={C.warning} />
          <StatusCard icon="hardware-chip-outline" label="Version" value="1.0.0" />
        </View>

        <Text style={s.sectionTitle}>{isArabic ? 'خط أنابيب التطوير' : 'Development pipeline'}</Text>
        <View style={s.pipeline}>
          {stages.map(([key, label, agent], index) => (
            <View key={key} style={s.stage}>
              <View style={[s.stageDot, index === 0 && s.stageDotActive]}><Ionicons name={index === 0 ? 'play' : 'ellipse-outline'} size={13} color={index === 0 ? '#fff' : C.muted} /></View>
              <View style={{ flex: 1 }}><Text style={s.stageLabel}>{label}</Text><Text style={s.stageAgent}>{agent}</Text></View>
              <Text style={[s.stageState, index === 0 && { color: C.success }]}>{index === 0 ? 'READY' : 'WAITING'}</Text>
            </View>
          ))}
        </View>

        <Text style={s.sectionTitle}>AI team activity</Text>
        <View style={s.activity}>
          {['Architecture Agent — Ready to analyse requirements', 'Coding Agent — Waiting for a project', 'Testing Agent — Waiting for source code', 'Security Agent — Standing by'].map((item, i) => (
            <View key={item} style={s.activityRow}><View style={[s.activityDot, i === 0 && { backgroundColor: C.success }]} /><Text style={s.activityText}>{item}</Text><Ionicons name="chevron-forward" size={15} color={C.faint} /></View>
          ))}
        </View>

        <View style={s.notice}><Ionicons name="information-circle-outline" size={18} color={C.primary} /><Text style={s.noticeText}>Build and installation results are reported only after a real supported build command succeeds. This client does not fabricate APKs or claim installation.</Text></View>
      </ScrollView>
    </SafeAreaView>
  );
}

function StatusCard({ icon, label, value, tone = C.text }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; tone?: string }) {
  return <View style={s.statusCard}><Ionicons name={icon} size={19} color={C.primary} /><Text style={s.cardLabel}>{label}</Text><Text style={[s.cardValue, { color: tone }]}>{value}</Text></View>;
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg }, scroll: { padding: 20, paddingBottom: 36, gap: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  eyebrow: { color: C.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.6 }, title: { color: C.text, fontSize: 28, fontWeight: '800', marginTop: 7, letterSpacing: -0.6 }, subtitle: { color: C.muted, fontSize: 13, marginTop: 5 },
  privateBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderColor: '#065f46', backgroundColor: '#03180f', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 6 }, privateText: { color: C.success, fontSize: 10, fontWeight: '800' },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 18, padding: 15, marginTop: 8 }, heroIcon: { width: 45, height: 45, borderRadius: 13, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }, heroTitle: { color: C.text, fontSize: 16, fontWeight: '700' }, heroText: { color: C.muted, fontSize: 12, lineHeight: 17, marginTop: 3 }, primaryBtn: { backgroundColor: C.primary, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 }, primaryBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  sectionTitle: { color: C.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1.1, textTransform: 'uppercase', marginTop: 9 }, statusGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, statusCard: { width: '48%', minHeight: 92, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: 13, gap: 7 }, cardLabel: { color: C.muted, fontSize: 11 }, cardValue: { fontSize: 17, fontWeight: '800' },
  pipeline: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 15, padding: 13, gap: 1 }, stage: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10 }, stageDot: { width: 27, height: 27, borderRadius: 14, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' }, stageDotActive: { backgroundColor: C.primary, borderColor: C.primary }, stageLabel: { color: C.text, fontSize: 13, fontWeight: '600' }, stageAgent: { color: C.muted, fontSize: 11, marginTop: 2 }, stageState: { color: C.faint, fontSize: 9, fontWeight: '800' },
  activity: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 15, paddingHorizontal: 13 }, activityRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border }, activityDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.faint }, activityText: { flex: 1, color: C.text, fontSize: 12 }, notice: { flexDirection: 'row', gap: 9, backgroundColor: '#0d1730', borderWidth: 1, borderColor: C.border, borderRadius: 13, padding: 13, marginTop: 4 }, noticeText: { flex: 1, color: C.muted, fontSize: 11, lineHeight: 17 },
});
