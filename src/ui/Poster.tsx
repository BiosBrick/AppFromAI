import { StyleSheet, Text, View, type AccessibilityActionEvent, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { safeIcon } from './AppIcon';
import { Press } from './motion';
import { C, R, colorFor, deep, gradient, mix, shift } from './theme';

type Props = {
  id: string; name: string; icon?: string; color?: string; text?: string;
  /** Il primo della griglia occupa tutta la larghezza. */
  wide?: boolean;
  onPress: () => void;
  onMore?: () => void;
  moreLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** Un'app come manifesto: il suo colore, la sua icona enorme che esce dal bordo, il suo nome. */
export function Poster({ id, name, icon, color, text, wide, onPress, onMore, moreLabel, style }: Props) {
  const base = colorFor(id, color);
  const low = deep(base, 6);
  const glyph = wide ? 210 : 138;
  // Il nome non si spezza mai a metà parola: se è lungo, si rimpicciolisce.
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length), 1);
  const size = Math.max(13, Math.min(wide ? 30 : 21, (wide ? 250 : 116) / (longest * 0.52)));
  return (
    <View style={style}>
      <Press
        accessibilityRole="button"
        accessibilityLabel={text ? `${name}. ${text}` : name}
        accessibilityActions={onMore ? [{ name: 'longpress', label: moreLabel }] : undefined}
        onAccessibilityAction={onMore ? (e: AccessibilityActionEvent) => { if (e.nativeEvent.actionName === 'longpress') onMore(); } : undefined}
        onPress={onPress}
        onLongPress={onMore}
        style={[s.poster, { minHeight: wide ? 208 : 184, backgroundColor: low }, gradient(`linear-gradient(165deg, ${shift(base, 14)}, ${base} 45%)`)]}
      >
        <View pointerEvents="none" style={{ position: 'absolute', right: -glyph * 0.2, top: -glyph * 0.12, transform: [{ rotate: '-14deg' }] }}>
          <Ionicons name={safeIcon(icon)} size={glyph} color={mix(base, '#ffffff', 0.34)} />
        </View>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, gradient(`linear-gradient(180deg, ${low}00 8%, ${low}d9 50%, ${low} 74%)`)]} />
        <Text numberOfLines={wide ? 2 : 3} maxFontSizeMultiplier={1.15} style={[s.name, { fontSize: size, lineHeight: size * 1.13 }]}>{name}</Text>
        {text ? <Text style={s.text}>{text}</Text> : null}
      </Press>
      {onMore ? (
        <Press accessibilityRole="button" accessibilityLabel={`${moreLabel ?? ''} ${name}`.trim()} onPress={onMore} style={s.more}>
          <View style={s.dots}><Ionicons name="ellipsis-horizontal" size={18} color="#ffffff" /></View>
        </Press>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  poster: { flexGrow: 1, borderRadius: R.lg, overflow: 'hidden', padding: 18, paddingTop: 84, justifyContent: 'flex-end', gap: 5 },
  name: { color: C.text, fontWeight: '900', letterSpacing: -0.6 },
  text: { color: C.text, fontSize: 14, lineHeight: 19 },
  more: { position: 'absolute', left: 4, top: 4, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  dots: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(10,10,13,0.62)', alignItems: 'center', justifyContent: 'center' },
});
