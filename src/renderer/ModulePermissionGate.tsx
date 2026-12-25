import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n/useI18n';
import type { MotherPermission } from '../types/generatedModule';
import type { IconName } from '../ui/AppIcon';
import { Button } from '../ui/kit';
import { C, R } from '../ui/theme';

const ICONS: Record<MotherPermission, IconName> = {
  camera: 'camera', audioRecorder: 'mic', qrScanner: 'qr-code', torch: 'flashlight', location: 'location',
  sensors: 'compass', linking: 'open', storage: 'save', network: 'globe', notifications: 'notifications',
};

type Props = {
  name: string;
  permissions: MotherPermission[];
  onAllow: () => void;
  onDeny: () => void;
  busy?: boolean;
};

export function ModulePermissionGate({ name, permissions, onAllow, onDeny, busy = false }: Props) {
  const { t, x } = useI18n();
  return (
    <ScrollView contentContainerStyle={s.scroll}>
      <Text accessibilityRole="header" style={s.title}>{x.permTitle(name)}</Text>
      <View style={s.list}>
        {permissions.map((p) => (
          <View key={p} style={s.row}>
            <Ionicons name={ICONS[p]} size={24} color={C.primary} />
            <Text style={s.label}>{x.perms[p]}</Text>
          </View>
        ))}
      </View>
      <Text style={s.body}>{x.permBody} {x.permDenyNote}</Text>
      <View style={{ gap: 8 }}>
        <Button label={busy ? t.permRequesting : t.permAllow} busy={busy} onPress={onAllow} />
        <Button label={t.permDeny} kind="plain" disabled={busy} onPress={onDeny} />
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 22, width: '100%', maxWidth: 520, alignSelf: 'center' },
  title: { color: C.text, fontSize: 25, lineHeight: 31, fontWeight: '800' },
  list: { backgroundColor: C.surface, borderRadius: R.md, paddingHorizontal: 18, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 56 },
  label: { flex: 1, color: C.text, fontSize: 17 },
  body: { color: C.muted, fontSize: 15, lineHeight: 22 },
});
