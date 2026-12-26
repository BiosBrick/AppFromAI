import { useCallback, useState } from 'react';
import { Alert, Animated, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { ModuleMenu } from '../../src/components/ModuleMenu';
import { useI18n } from '../../src/i18n/useI18n';
import { listModules, upsertFromRawJson } from '../../src/modules/moduleStore';
import type { StoredModule } from '../../src/types/generatedModule';
import { AppIcon } from '../../src/ui/AppIcon';
import { Button } from '../../src/ui/kit';
import { Rise, Stage, useTopShade } from '../../src/ui/motion';
import { Poster } from '../../src/ui/Poster';
import { useTabSpace } from '../../src/ui/TabBar';
import { C, DISPLAY, colorFor } from '../../src/ui/theme';
import { useDeviceLayout } from '../../src/utils/deviceLayout';

export default function LibraryScreen() {
  const router = useRouter();
  const { t, x } = useI18n();
  const { screenWidth } = useDeviceLayout();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabSpace();
  const top = useTopShade(insets.top);
  const [modules, setModules] = useState<StoredModule[] | null>(null);
  const [selected, setSelected] = useState<StoredModule | null>(null);

  const load = useCallback(async () => setModules(await listModules()), []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const paste = async () => {
    const text = (await Clipboard.getStringAsync()).trim();
    if (!text) {
      Alert.alert(x.paste, x.pasteEmpty);
      return;
    }
    const saved = await upsertFromRawJson(text);
    if (saved.ok) await load();
    else Alert.alert(x.paste, x.pasteInvalid);
  };

  const columns = Math.max(2, Math.floor((screenWidth - 28) / 210));
  // La più recente apre la pagina, a tutta larghezza.
  const sorted = modules && [...modules].sort((a, b) => (b.updatedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.createdAt));

  return (
    <View style={s.safe}>
      {sorted === null ? null : sorted.length === 0 ? (
        <>
          <Stage color="#5a3dff" />
          <ScrollView contentContainerStyle={[s.empty, { paddingTop: insets.top + 32, paddingBottom: tabSpace }]}>
            <View style={{ flexDirection: 'row', marginBottom: 14 }}>
              <View style={{ transform: [{ rotate: '-10deg' }, { translateY: 10 }] }}><AppIcon id="a" icon="wallet" color="#14a37f" size={84} /></View>
              <View style={{ zIndex: 1, marginHorizontal: -10 }}><AppIcon id="b" icon="game-controller" color="#6b4dff" size={96} /></View>
              <View style={{ transform: [{ rotate: '10deg' }, { translateY: 10 }] }}><AppIcon id="c" icon="flame" color="#f2683c" size={84} /></View>
            </View>
            <Text accessibilityRole="header" style={s.emptyTitle}>{t.emptyTitle}</Text>
            <Text style={s.emptyBody}>{x.emptyBody}</Text>
            <Button label={x.goCreate} icon="sparkles" onPress={() => router.navigate('/(tabs)')} />
            <Button label={x.paste} icon="clipboard-outline" kind="secondary" onPress={() => void paste()} />
          </ScrollView>
        </>
      ) : (
        <Animated.ScrollView onScroll={top.onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, paddingTop: insets.top + 12, paddingBottom: tabSpace, gap: 18 }}>
          <Stage color={colorFor(sorted[0].id, sorted[0].manifest.color)} style={{ bottom: undefined, height: 460 }} />
          <View style={s.header}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.2} style={s.title}>{t.modulesTitle}</Text>
            <Button label={x.paste} icon="clipboard-outline" kind="secondary" onPress={() => void paste()} style={{ minHeight: 46, paddingHorizontal: 16, backgroundColor: 'rgba(10,10,13,0.45)' }} />
          </View>
          <View style={s.grid}>
            {sorted.map((m, i) => (
              <Rise key={m.id} delay={Math.min(i, 8) * 45} style={{ width: `${100 / (i === 0 ? 1 : columns)}%`, padding: 6 }}>
                <Poster
                  id={m.id} name={m.name} icon={m.manifest.icon} color={m.manifest.color} wide={i === 0} moreLabel={x.more}
                  onPress={() => router.push(`/module/${m.id}`)} onMore={() => setSelected(m)} style={{ flexGrow: 1 }}
                />
              </Rise>
            ))}
          </View>
        </Animated.ScrollView>
      )}
      {top.shade}

      <ModuleMenu module={selected} onClose={() => setSelected(null)} onChanged={() => void load()} />
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 6 },
  title: { ...DISPLAY, fontSize: 40, lineHeight: 44, letterSpacing: -1.6, flexShrink: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  empty: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 32 },
  emptyTitle: { ...DISPLAY, fontSize: 34, lineHeight: 38, textAlign: 'center' },
  emptyBody: { color: '#e4e4ec', fontSize: 17, lineHeight: 24, textAlign: 'center', marginBottom: 8 },
});
