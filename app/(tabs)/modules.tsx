import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { ModuleMenu } from '../../src/components/ModuleMenu';
import { useI18n } from '../../src/i18n/useI18n';
import { listModules, upsertFromRawJson } from '../../src/modules/moduleStore';
import type { StoredModule } from '../../src/types/generatedModule';
import { AppIcon } from '../../src/ui/AppIcon';
import { Button } from '../../src/ui/kit';
import { C } from '../../src/ui/theme';
import { useDeviceLayout } from '../../src/utils/deviceLayout';

export default function LibraryScreen() {
  const router = useRouter();
  const { t, x } = useI18n();
  const { screenWidth } = useDeviceLayout();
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

  const columns = Math.max(3, Math.floor((screenWidth - 24) / 116));

  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
      <View style={s.header}>
        <Text accessibilityRole="header" style={s.title}>{t.modulesTitle}</Text>
        <Button label={x.paste} icon="clipboard-outline" kind="plain" onPress={() => void paste()} style={{ paddingHorizontal: 8 }} />
      </View>

      {modules === null ? null : modules.length === 0 ? (
        <View style={s.empty}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <AppIcon id="a" icon="wallet" color="#14a37f" size={52} />
            <AppIcon id="b" icon="game-controller" color="#6b4dff" size={52} />
            <AppIcon id="c" icon="flame" color="#f2683c" size={52} />
          </View>
          <Text style={s.emptyTitle}>{t.emptyTitle}</Text>
          <Text style={s.emptyBody}>{x.emptyBody}</Text>
          <Button label={x.goCreate} onPress={() => router.navigate('/(tabs)')} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 32, gap: 20 }}>
          <View style={s.grid}>
            {modules.map((m) => (
              <Pressable
                key={m.id}
                accessibilityRole="button"
                accessibilityLabel={m.name}
                accessibilityActions={[{ name: 'longpress', label: x.more }]}
                onAccessibilityAction={() => setSelected(m)}
                onPress={() => router.push(`/module/${m.id}`)}
                onLongPress={() => setSelected(m)}
                style={({ pressed }) => [s.cell, { width: `${100 / columns}%` }, pressed && { opacity: 0.6 }]}
              >
                <AppIcon id={m.id} icon={m.manifest.icon} color={m.manifest.color} size={68} />
                <Text numberOfLines={2} style={s.name}>{m.name}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={s.hint}>{x.holdHint}</Text>
        </ScrollView>
      )}

      <ModuleMenu module={selected} onClose={() => setSelected(null)} onChanged={() => void load()} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10 },
  title: { color: C.text, fontSize: 30, fontWeight: '800', flexShrink: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 22, paddingTop: 10 },
  cell: { alignItems: 'center', gap: 8, paddingHorizontal: 6 },
  name: { color: C.text, fontSize: 14, lineHeight: 18, textAlign: 'center' },
  hint: { color: C.faint, fontSize: 14, lineHeight: 20, textAlign: 'center', paddingHorizontal: 24 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 32 },
  emptyTitle: { color: C.text, fontSize: 21, fontWeight: '700', marginTop: 6 },
  emptyBody: { color: C.muted, fontSize: 16, lineHeight: 23, textAlign: 'center', marginBottom: 6 },
});
