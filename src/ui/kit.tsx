import type { ReactNode } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View,
  type StyleProp, type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { IconName } from './AppIcon';
import { C, R } from './theme';

type ButtonProps = {
  label: string;
  icon?: IconName;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'plain';
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, icon, onPress, kind = 'primary', disabled, busy, style }: ButtonProps) {
  const color = kind === 'primary' ? '#ffffff' : kind === 'secondary' ? C.text : C.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        kind === 'primary' && { backgroundColor: '#6655f0' },
        kind === 'secondary' && { backgroundColor: C.raised, borderWidth: 1, borderColor: C.border },
        { opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={color} size="small" /> : icon ? <Ionicons name={icon} size={19} color={color} /> : null}
      <Text style={[s.buttonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, icon, on, onPress }: { label: string; icon?: IconName; on?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => [s.chip, on && s.chipOn, pressed && { opacity: 0.7 }]}
    >
      {icon ? <Ionicons name={icon} size={17} color={on ? C.text : C.muted} /> : null}
      <Text style={s.chipText}>{label}</Text>
    </Pressable>
  );
}

/** Pannello dal basso: usa lo stesso contenitore per menu, moduli di testo e scelte. */
export function Sheet({ visible, title, onClose, children }: { visible: boolean; title?: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Pressable style={s.backdrop} onPress={onClose} accessible={false} />
        <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
          <View style={s.handle} />
          {title ? <Text accessibilityRole="header" style={s.sheetTitle}>{title}</Text> : null}
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 14 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function MenuRow({ icon, label, danger, onPress }: { icon: IconName; label: string; danger?: boolean; onPress: () => void }) {
  const color = danger ? C.error : C.text;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.menuRow, pressed && { backgroundColor: C.raised }]}>
      <Ionicons name={icon} size={21} color={danger ? C.error : C.muted} />
      <Text style={{ color, fontSize: 16, fontWeight: '500', flex: 1 }}>{label}</Text>
    </Pressable>
  );
}

export const inputStyle = {
  backgroundColor: C.bg, borderRadius: R.md, borderWidth: 1, borderColor: C.border,
  paddingHorizontal: 16, paddingVertical: 14, color: C.text, fontSize: 16,
} as const;

const s = StyleSheet.create({
  button: { minHeight: 50, paddingHorizontal: 20, borderRadius: R.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  buttonText: { fontSize: 16, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 15, borderRadius: 22,
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.border,
  },
  chipOn: { backgroundColor: C.primarySoft, borderColor: C.primary },
  chipText: { color: C.text, fontSize: 15, fontWeight: '500' },
  backdrop: { flex: 1, backgroundColor: 'rgba(3,5,10,0.68)' },
  sheet: {
    backgroundColor: C.surface, borderTopLeftRadius: R.lg, borderTopRightRadius: R.lg, paddingHorizontal: 20, paddingTop: 10,
    gap: 16, maxHeight: '85%', width: '100%', maxWidth: 640, alignSelf: 'center',
  },
  handle: { width: 38, height: 4, borderRadius: 2, backgroundColor: C.border, alignSelf: 'center' },
  sheetTitle: { color: C.text, fontSize: 20, fontWeight: '700' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 52, paddingHorizontal: 8, borderRadius: R.sm },
});
