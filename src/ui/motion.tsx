import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { C, deep, gradient, mix, shift } from './theme';

let reducedNow = false;
const reducedListeners = new Set<() => void>();
const setReduced = (value: boolean) => { reducedNow = value; reducedListeners.forEach((tell) => tell()); };
void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);

/** Chi ha chiesto meno movimento al telefono vede tutto fermo. */
export const useReducedMotion = (): boolean =>
  useSyncExternalStore((tell) => { reducedListeners.add(tell); return () => { reducedListeners.delete(tell); }; }, () => reducedNow);

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Tutto ciò che si tocca cede un poco sotto il dito. */
export function Press({ style, children, onPressIn, onPressOut, ...rest }: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const scale = useRef(new Animated.Value(1)).current;
  const reduced = useReducedMotion();
  const to = (toValue: number) => { if (!reduced) Animated.spring(scale, { toValue, speed: 40, bounciness: toValue === 1 ? 9 : 0, useNativeDriver: true }).start(); };
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => { to(0.96); onPressIn?.(e); }}
      onPressOut={(e) => { to(1); onPressOut?.(e); }}
      style={[style, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}

/** Entra dal basso, un elemento dopo l'altro. */
export function Rise({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    const run = Animated.timing(v, { toValue: 1, duration: 420, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [v, delay]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: reduced ? 0 : v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

const turn = (color: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return r > g && r >= b ? [-22, -62] : [26, 58];
};

function Wash({ color, base }: { color: string; base: string }) {
  const c = deep(color, 5.4);
  // Si gira sempre lontano dal giallo, che scurito diventa verde oliva.
  const [warm, cool] = turn(color).map((degrees) => deep(shift(color, degrees), 5.4));
  return (
    <View
      style={[StyleSheet.absoluteFill, gradient(
        `linear-gradient(180deg, ${base}00 30%, ${base} 100%), radial-gradient(circle at 96% 4%, ${warm} 0%, ${warm}00 62%), radial-gradient(circle at 0% 46%, ${cool} 0%, ${cool}00 58%), linear-gradient(180deg, ${c}, ${mix(c, base, 0.35)})`
      )]}
    />
  );
}

function Layer({ color, base, still, onDone }: { color: string; base: string; still: boolean; onDone: () => void }) {
  const v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    const run = Animated.timing(v, { toValue: 1, duration: still ? 0 : 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    run.start(({ finished }) => { if (finished) onDone(); });
    return () => run.stop();
    // Ogni strato entra una volta sola.
  }, []);
  return <Animated.View style={[StyleSheet.absoluteFill, { opacity: v }]}><Wash color={color} base={base} /></Animated.View>;
}

/** Il colore dell'app che riempie lo schermo e sfuma nel nero. Ogni nuovo colore entra sopra quelli che c'erano, senza salti. */
export function Stage({ color, base = C.bg, style }: { color: string; base?: string; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [layers, setLayers] = useState([{ id: 0, color }]);
  useEffect(() => {
    setLayers((all) => (all[all.length - 1].color === color ? all : [...all, { id: all[all.length - 1].id + 1, color }]));
  }, [color]);
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[StyleSheet.absoluteFill, style]}>
      {layers.map((l) => (
        <Layer key={l.id} color={l.color} base={base} still={reduced || l.id === 0} onDone={() => setLayers((all) => all.filter((o) => o.id >= l.id))} />
      ))}
    </View>
  );
}

/** Scorrendo, un velo scuro separa il contenuto dall'orologio e dalle icone di sistema. */
export function useTopShade(height: number) {
  const y = useRef(new Animated.Value(0)).current;
  return {
    onScroll: Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: true }),
    shade: (
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: height + 22, opacity: y.interpolate({ inputRange: [0, 70], outputRange: [0, 1], extrapolate: 'clamp' }) }, gradient(`linear-gradient(180deg, ${C.bg} 55%, ${C.bg}00)`)]}
      />
    ),
  };
}
