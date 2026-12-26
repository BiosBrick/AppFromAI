import type { ReactNode } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View,
  type StyleProp, type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { IconName } from './AppIcon';
import { Press } from './motion';
import { C, DISPLAY, R } from './theme';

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
  const color = kind === 'primary' ? C.onPrimary : C.text;
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled || busy), busy: Boolean(busy) }}
      disabled={disabled || busy}
      onPress={onPress}
      style={[
        s.button,
        kind === 'primary' && { backgroundColor: C.primary },
        kind === 'secondary' && { backgroundColor: 'rgba(255,255,255,0.13)' },
        disabled && { opacity: 0.45 },
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={color} size="small" /> : icon ? <Ionicons name={icon} size={20} color={color} /> : null}
      <Text style={[s.buttonText, { color }]}>{label}</Text>
    </Press>
  );
}

export function Chip({ label, icon, on, onPress }: { label: string; icon?: IconName; on?: boolean; onPress: () => void }) {
  return (
    <Press accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[s.chip, on && s.chipOn]}>
      {icon ? <Ionicons name={icon} size={17} color={on ? C.onPrimary : C.text} /> : null}
      <Text style={[s.chipText, on && { color: C.onPrimary }]}>{label}</Text>
    </Press>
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
      <Text style={{ color, fontSize: 17, fontWeight: '600', flex: 1 }}>{label}</Text>
    </Pressable>
  );
}

export const inputStyle = {
  backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: R.md,
  paddingHorizontal: 18, paddingVertical: 16, color: C.text, fontSize: 17,
} as const;

const s = StyleSheet.create({
  button: { minHeight: 56, paddingHorizontal: 22, borderRadius: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  buttonText: { fontSize: 17, fontWeight: '800', flexShrink: 1, textAlign: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46, paddingHorizontal: 17, paddingVertical: 10, borderRadius: 23, backgroundColor: 'rgba(255,255,255,0.13)' },
  chipOn: { backgroundColor: C.primary },
  chipText: { color: C.text, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)' },
  sheet: {
    backgroundColor: C.surface, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, paddingHorizontal: 20, paddingTop: 10,
    gap: 16, maxHeight: '85%', width: '100%', maxWidth: 640, alignSelf: 'center',
  },
  handle: { width: 44, height: 5, borderRadius: 3, backgroundColor: '#4a4a57', alignSelf: 'center' },
  sheetTitle: { ...DISPLAY, fontSize: 28, lineHeight: 32 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 58, paddingHorizontal: 10, borderRadius: R.sm },
});
