import { useEffect, useRef, useState } from 'react';
import { Animated, Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ComponentProps } from 'react';
import type { IconName } from './AppIcon';
import { useReducedMotion } from './motion';
import { C, gradient } from './theme';

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const ICONS: Record<string, [on: IconName, off: IconName]> = {
  index: ['sparkles', 'sparkles-outline'],
  modules: ['grid', 'grid-outline'],
  settings: ['options', 'options-outline'],
};
const HEIGHT = 68;

/** Spazio da lasciare in fondo alle schermate: la barra galleggia sopra il contenuto. */
export function useTabSpace(): number {
  return useSafeAreaInsets().bottom + HEIGHT + 32;
}

export function TabBar({ state, descriptors, navigation }: BarProps) {
  const insets = useSafeAreaInsets();
  const [typing, setTyping] = useState(false);
  const [width, setWidth] = useState(0);
  const slot = (width - 12) / state.routes.length;
  const at = useRef(new Animated.Value(state.index)).current;

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subs = [Keyboard.addListener('keyboardDidShow', () => setTyping(true)), Keyboard.addListener('keyboardDidHide', () => setTyping(false))];
    return () => subs.forEach((sub) => sub.remove());
  }, []);
  const reduced = useReducedMotion();
  useEffect(() => { if (reduced) at.setValue(state.index); else Animated.spring(at, { toValue: state.index, speed: 18, bounciness: 7, useNativeDriver: true }).start(); }, [at, state.index, reduced]);

  if (typing) return null;
  return (
    <View pointerEvents="box-none" style={[s.wrap, { paddingBottom: Math.max(insets.bottom, 10) + 6 }, gradient(`linear-gradient(180deg, ${C.bg}00, ${C.bg} 62%)`)]}>
      <View style={s.bar} accessibilityRole="tablist" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? <Animated.View style={[s.pill, { width: slot, transform: [{ translateX: Animated.multiply(at, slot) }] }]} /> : null}
        {state.routes.map((route, i) => {
          const on = state.index === i;
          const label = String(descriptors[route.key].options.title ?? route.name);
          const [full, line] = ICONS[route.name] ?? ICONS.index;
          return (
            <Pressable
              key={route.key} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} style={s.tab}
              onPress={() => {
                const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!on && !event.defaultPrevented) navigation.navigate(route.name, route.params);
              }}
            >
              <Ionicons name={on ? full : line} size={21} color={on ? C.onPrimary : C.muted} />
              <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontSize: 12, fontWeight: '700', color: on ? C.onPrimary : C.muted }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 28, alignItems: 'center' },
  bar: {
    flexDirection: 'row', width: '100%', maxWidth: 400, height: HEIGHT, padding: 5, borderRadius: HEIGHT / 2,
    backgroundColor: '#1b1b21', borderWidth: 1, borderColor: C.border, boxShadow: '0 12px 32px rgba(0,0,0,0.6)',
  },
  pill: { position: 'absolute', left: 5, top: 5, bottom: 5, borderRadius: HEIGHT / 2, backgroundColor: C.primary },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: HEIGHT / 2 },
});
