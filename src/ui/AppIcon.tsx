import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colorFor, readableOn } from './theme';

export type IconName = keyof typeof Ionicons.glyphMap;

/** I modelli inventano nomi di icone: si accettano solo quelli esistenti. */
export function safeIcon(name: unknown, fallback: IconName = 'cube'): IconName {
  if (typeof name !== 'string') return fallback;
  const clean = name.trim().toLowerCase().replace(/^(ios|md)-/, '');
  return clean in Ionicons.glyphMap ? (clean as IconName) : fallback;
}

export function AppIcon({ id, icon, color, size = 60 }: { id: string; icon?: string; color?: string; size?: number }) {
  const base = colorFor(id, color);
  const radius = size * 0.26;
  const gradientId = `g-${base.slice(1)}`;
  return (
    <View style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#ffffff" stopOpacity={0.28} />
            <Stop offset="0.55" stopColor="#ffffff" stopOpacity={0} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0.28} />
          </LinearGradient>
        </Defs>
        <Rect width={size} height={size} fill={base} />
        <Rect width={size} height={size} fill={`url(#${gradientId})`} />
      </Svg>
      <View style={styles.center}>
        <Ionicons name={safeIcon(icon)} size={size * 0.5} color={readableOn(base)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
});
