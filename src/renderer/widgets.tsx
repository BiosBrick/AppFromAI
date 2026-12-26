import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, Switch, Text, View, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { formatNumber, interpolate } from '../modules/template';
import { PRIMARY_KEYS, pointValue } from '../modules/wiringCheck';
import type { ChartPoint, UiNode } from '../types/uiNodes';
import { safeIcon } from '../ui/AppIcon';
import { Press } from '../ui/motion';
import { gradient, mix, readableOn, shift } from '../ui/theme';
import type { RenderCtx, ResolvedTheme } from './components';

type NodeOf<T extends UiNode['type']> = Extract<UiNode, { type: T }>;
type WidgetProps<T extends UiNode['type']> = { node: NodeOf<T>; ctx: RenderCtx; style: ViewStyle };

const CHART_COLORS = ['#7c6cff', '#22c1a4', '#ffb03a', '#ef5f86', '#38a7f0', '#a3d14b', '#d078f2', '#ff8052'];

const toNumber = (v: unknown, fallback = 0) => {
  const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

function Label({ children, theme }: { children: string; theme: ResolvedTheme }) {
  return <Text style={{ color: theme.muted, fontSize: 15, fontWeight: '600' }}>{children}</Text>;
}

export function SwitchWidget({ node, ctx, style }: WidgetProps<'switch'>) {
  const value = ctx.state[node.bind] === true || ctx.state[node.bind] === 'true';
  const onChange = (next: boolean) => {
    ctx.setState({ [node.bind]: next });
    if (node.action) void ctx.onButton(node.action, { value: next });
  };
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }, style]}>
      <Text style={{ flex: 1, color: ctx.theme.text, fontSize: 16 }}>{node.label ?? ''}</Text>
      <Switch
        accessibilityLabel={node.label}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: ctx.theme.border, true: ctx.theme.primary }}
        thumbColor="#ffffff"
        ios_backgroundColor={ctx.theme.border}
      />
    </View>
  );
}

export function SliderWidget({ node, ctx, style }: WidgetProps<'slider'>) {
  const min = node.min ?? 0;
  const max = Math.max(node.max ?? 100, min + 0.0001);
  const step = node.step ?? 1;
  const value = Math.min(max, Math.max(min, toNumber(ctx.state[node.bind], min)));
  const ratio = (value - min) / (max - min);
  const width = useRef(1);
  const startX = useRef(0);
  const latest = useRef({ node, ctx, min, max, step, value });
  latest.current = { node, ctx, min, max, step, value };

  const setFromX = (x: number) => {
    const l = latest.current;
    const raw = l.min + Math.min(1, Math.max(0, x / width.current)) * (l.max - l.min);
    const snapped = Math.min(l.max, l.min + Math.round((raw - l.min) / l.step) * l.step);
    const next = Math.round(snapped * 1e6) / 1e6;
    if (next !== l.value) {
      l.value = next;
      l.ctx.setState({ [l.node.bind]: next });
    }
  };
  const commit = () => {
    const l = latest.current;
    if (l.node.action) void l.ctx.onButton(l.node.action, { value: l.value });
  };
  const nudge = (dir: 1 | -1) => {
    const l = latest.current;
    const next = Math.min(l.max, Math.max(l.min, Math.round((l.value + dir * l.step) * 1e6) / 1e6));
    l.value = next;
    l.ctx.setState({ [l.node.bind]: next });
    commit();
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: (_, g) => Math.abs(g.dy) > Math.abs(g.dx) + 8,
      onPanResponderGrant: (e) => {
        startX.current = e.nativeEvent.locationX;
        setFromX(startX.current);
      },
      onPanResponderMove: (_, g) => setFromX(startX.current + g.dx),
      onPanResponderRelease: commit,
      onPanResponderTerminate: commit,
    })
  ).current;

  return (
    <View style={[{ gap: 4 }, style]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
        <View style={{ flex: 1 }}><Label theme={ctx.theme}>{node.label ?? ''}</Label></View>
        <Text style={{ color: ctx.theme.text, fontSize: 24, fontWeight: '900', letterSpacing: -0.6, fontVariant: ['tabular-nums'] }}>
          {formatNumber(value)}
          {node.unit ? ` ${node.unit}` : ''}
        </Text>
      </View>
      <View
        {...pan.panHandlers}
        onLayout={(e) => { width.current = Math.max(1, e.nativeEvent.layout.width); }}
        style={{ height: 44, justifyContent: 'center' }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={node.label}
        accessibilityValue={{ min, max, now: value, text: `${formatNumber(value)} ${node.unit ?? ''}` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      >
        <View pointerEvents="none" style={{ height: 14, borderRadius: 7, backgroundColor: ctx.theme.border }}>
          <View style={{ width: `${ratio * 100}%`, height: 14, borderRadius: 7, backgroundColor: ctx.theme.primary }} />
        </View>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute', left: `${ratio * 100}%`, marginLeft: -16, width: 32, height: 32, borderRadius: 16,
            backgroundColor: '#ffffff', borderWidth: 4, borderColor: ctx.theme.primary, boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
          }}
        />
      </View>
    </View>
  );
}

export function SelectWidget({ node, ctx, style }: WidgetProps<'select'>) {
  const current = String(ctx.state[node.bind] ?? '');
  return (
    <View style={[{ gap: 8 }, style]}>
      {node.label ? <Label theme={ctx.theme}>{node.label}</Label> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
        {node.options.map((o) => {
          const on = o.value === current;
          return (
            <Press
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => {
                ctx.setState({ [node.bind]: o.value });
                if (node.action) void ctx.onButton(node.action, { value: o.value });
              }}
              style={{
                paddingHorizontal: 18, paddingVertical: 10, minHeight: 46, justifyContent: 'center', borderRadius: 23,
                backgroundColor: on ? ctx.theme.primary : mix(ctx.theme.surface, ctx.theme.text, 0.09),
              }}
            >
              <Text style={{ color: on ? readableOn(ctx.theme.primary) : ctx.theme.text, fontSize: 16, fontWeight: on ? '800' : '600' }}>
                {o.label}
              </Text>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

export function ProgressWidget({ node, ctx, style }: WidgetProps<'progress'>) {
  const value = toNumber(ctx.state[node.bind]);
  const max = toNumber(node.maxBind ? ctx.state[node.maxBind] : node.max, node.max ?? 100) || 1;
  const ratio = Math.min(1, Math.max(0, value / max));
  const color = node.color ?? ctx.theme.primary;
  const label = interpolate(node.label ?? '', ctx.state);
  const a11y = { min: 0, max: Math.round(max), now: Math.round(value) };

  if (node.variant === 'ring') {
    const size = Math.min(300, Math.max(56, node.size ?? 180));
    const stroke = Math.max(7, size * 0.1);
    const r = (size - stroke) / 2;
    const len = 2 * Math.PI * r;
    // Al centro sta sempre un numero; una scritta senza cifre va sotto, in piccolo.
    const named = label !== '' && !/\d/.test(label);
    const big = label && !named ? label : named && max !== 100 ? `${formatNumber(value)}/${formatNumber(max)}` : `${Math.round(ratio * 100)}%`;
    return (
      <View
        style={[{ alignSelf: 'center', width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}
        accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={a11y}
      >
        {node.swellBind ? <Swell value={toNumber(ctx.state[node.swellBind])} size={size - stroke * 2.5} color={color} /> : null}
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
          <Defs>
            <LinearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={mix(shift(color, 24), '#ffffff', 0.2)} />
              <Stop offset="1" stopColor={color} />
            </LinearGradient>
          </Defs>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={ctx.theme.border} strokeWidth={stroke} fill="none" />
          {ratio > 0 ? (
            <Circle
              cx={size / 2} cy={size / 2} r={r} stroke="url(#ring)" strokeWidth={stroke} fill="none" strokeLinecap="round"
              strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - ratio)}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          ) : null}
        </Svg>
        <Text
          numberOfLines={big.includes(' ') ? 2 : 1} adjustsFontSizeToFit maxFontSizeMultiplier={1}
          style={{ color: ctx.theme.text, fontSize: size * Math.min(0.22, 1.2 / Math.max(4, big.includes(' ') ? big.length / 1.6 : big.length)), fontWeight: '900', letterSpacing: -size * 0.006, textAlign: 'center', maxWidth: size * 0.72, fontVariant: ['tabular-nums'] }}
        >
          {big}
        </Text>
        {named ? <Text numberOfLines={2} maxFontSizeMultiplier={1.2} style={{ color: ctx.theme.muted, fontSize: Math.max(12, size * 0.075), fontWeight: '600', textAlign: 'center', maxWidth: size * 0.6 }}>{label}</Text> : null}
      </View>
    );
  }
  return (
    <View style={[{ gap: 8 }, style]} accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={a11y}>
      {label ? <Label theme={ctx.theme}>{label}</Label> : null}
      <View style={{ height: 14, borderRadius: 7, backgroundColor: ctx.theme.border, overflow: 'hidden' }}>
        <View style={{ width: `${ratio * 100}%`, height: 14, borderRadius: 7, backgroundColor: color }} />
      </View>
    </View>
  );
}

/** Cerchio che cresce e si restringe seguendo un valore 0-100. */
function Swell({ value, size, color }: { value: number; size: number; color: string }) {
  const scale = useRef(new Animated.Value(value)).current;
  useEffect(() => { Animated.timing(scale, { toValue: value, duration: 260, easing: Easing.linear, useNativeDriver: true }).start(); }, [scale, value]);
  return <Animated.View style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: color, opacity: 0.3, transform: [{ scale: scale.interpolate({ inputRange: [0, 100], outputRange: [0.35, 1], extrapolate: 'clamp' }) }] }} />;
}

function toPoints(raw: unknown): ChartPoint[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((p) => {
    if (p && typeof p === 'object') {
      const o = p as Record<string, unknown>;
      return {
        label: String(o.label ?? o.name ?? o.title ?? ''),
        value: toNumber(pointValue(o)),
        color: typeof o.color === 'string' ? o.color : undefined,
      };
    }
    return { value: toNumber(p) };
  });
}

export function ChartWidget({ node, ctx, style }: WidgetProps<'chart'>) {
  const [width, setWidth] = useState(0);
  const { theme } = ctx;
  const points = toPoints(ctx.state[node.bind]).slice(-60);
  const height = Math.min(400, Math.max(80, node.height ?? 170));
  const color = node.color ?? theme.primary;
  const summary = points.map((p) => `${p.label ?? ''} ${formatNumber(p.value)}`).join(', ');

  if (points.length === 0 || points.every((p) => p.value === 0)) {
    return (
      <View style={[{ height: 96, alignItems: 'center', justifyContent: 'center', gap: 6 }, style]}>
        <Ionicons name="stats-chart-outline" size={24} color={theme.muted} />
        <Text style={{ color: theme.muted, fontSize: 14 }}>{node.emptyText ?? '—'}</Text>
      </View>
    );
  }

  if (node.kind === 'donut') {
    const size = height;
    const stroke = size * 0.17;
    const r = (size - stroke) / 2;
    const len = 2 * Math.PI * r;
    const shown = points.filter((p) => p.value > 0);
    const total = shown.reduce((t, p) => t + p.value, 0);
    let offset = 0;
    return (
      <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 18 }, style]} accessible accessibilityLabel={summary}>
        <Svg width={size} height={size}>
          {shown.map((p, i) => {
            const part = (p.value / total) * len;
            const gap = shown.length > 1 ? 3 : 0;
            const arc = (
              <Circle
                key={i} cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke}
                stroke={p.color ?? CHART_COLORS[i % CHART_COLORS.length]}
                strokeDasharray={`${Math.max(1, part - gap)} ${len}`} strokeDashoffset={-offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            );
            offset += part;
            return arc;
          })}
        </Svg>
        <View style={{ flex: 1, gap: 8 }}>
          {shown.slice(0, 6).map((p, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: p.color ?? CHART_COLORS[i % CHART_COLORS.length] }} />
              <Text numberOfLines={1} style={{ flex: 1, color: theme.text, fontSize: 14 }}>{p.label}</Text>
              <Text style={{ color: theme.muted, fontSize: 14, fontVariant: ['tabular-nums'] }}>{Math.round((p.value / total) * 100)}%</Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  const top = Math.max(...points.map((p) => p.value), 0);
  const bottom = Math.min(...points.map((p) => p.value), 0);
  const range = top - bottom || 1;
  const plot = height - 22;
  const y = (v: number) => 6 + (1 - (v - bottom) / range) * (plot - 12);
  const every = Math.ceil(points.length / 7);

  let body = null;
  if (width > 0 && node.kind === 'line') {
    // Ogni punto sta al centro della propria etichetta.
    const x = (i: number) => ((i + 0.5) * width) / points.length;
    const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
    body = (
      <Svg width={width} height={plot}>
        <Path d={`${line} L${x(points.length - 1)},${plot} L${x(0)},${plot} Z`} fill={color} opacity={0.16} />
        <Path d={line} stroke={color} strokeWidth={4} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx={x(points.length - 1)} cy={y(points[points.length - 1].value)} r={5} fill={color} />
      </Svg>
    );
  } else if (width > 0) {
    const slot = width / points.length;
    const bar = Math.min(44, slot * 0.72);
    body = (
      <View style={{ height: plot }}>
        {points.map((p, i) => (
          <View
            key={i}
            style={{
              position: 'absolute', left: slot * i + (slot - bar) / 2, width: bar, borderRadius: Math.min(12, bar / 3),
              top: Math.min(y(p.value), y(0)), height: Math.max(2, Math.abs(y(p.value) - y(0))),
              backgroundColor: p.color ?? color, ...(p.value > 0 ? gradient(`linear-gradient(180deg, ${mix(p.color ?? color, '#ffffff', 0.22)}, ${p.color ?? color})`) : {}),
            }}
          />
        ))}
      </View>
    );
  }

  return (
    <View
      style={[{ height }, style]} accessible accessibilityLabel={summary}
      onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}
    >
      {body}
      <View style={{ flexDirection: 'row', height: 22, alignItems: 'flex-end' }}>
        {points.map((p, i) => (
          <Text key={i} numberOfLines={1} style={{ flex: 1, textAlign: 'center', color: theme.muted, fontSize: 12 }}>
            {i % every === 0 ? p.label ?? '' : ''}
          </Text>
        ))}
      </View>
    </View>
  );
}

export function StatWidget({ node, ctx, style }: WidgetProps<'stat'>) {
  const raw = ctx.state[node.bind];
  const value = raw == null || raw === '' ? '0' : typeof raw === 'number' ? formatNumber(raw) : String(raw);
  return (
    <View
      accessible
      style={[
        { padding: 18, gap: 6, borderRadius: 24, backgroundColor: ctx.theme.surface, borderWidth: 1, borderColor: ctx.theme.border },
        style,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {node.icon ? <Ionicons name={safeIcon(node.icon, 'ellipse')} size={18} color={node.color ?? ctx.theme.primary} /> : null}
        <Text numberOfLines={1} style={{ flex: 1, color: ctx.theme.muted, fontSize: 14, fontWeight: '600' }}>{node.label}</Text>
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: ctx.theme.text, fontSize: 36, fontWeight: '900', letterSpacing: -1.2, fontVariant: ['tabular-nums'] }}>
        {value}
        {node.unit ? <Text style={{ fontSize: 17, letterSpacing: 0, color: ctx.theme.muted, fontWeight: '600' }}> {node.unit}</Text> : null}
      </Text>
    </View>
  );
}


/** Senza chiavi esplicite mostra il primo campo leggibile e il resto come dettaglio. */
function describeItem(item: unknown, node: NodeOf<'list'>): { title: string; subtitle: string } {
  if (item == null || typeof item !== 'object') return { title: String(item ?? ''), subtitle: '' };
  const o = item as Record<string, unknown>;
  // Una chiave che nessun dato possiede darebbe righe vuote: meglio mostrare quello che c'è.
  const has = (k?: string): k is string => Boolean(k) && o[k as string] != null;
  const titleKey = has(node.titleKey) ? node.titleKey : PRIMARY_KEYS.find((k) => o[k] != null && o[k] !== '');
  const title = titleKey ? String(o[titleKey] ?? '') : '';
  if (title && has(node.subtitleKey)) return { title, subtitle: String(o[node.subtitleKey] ?? '') };
  if (title && node.titleKey && titleKey === node.titleKey) return { title, subtitle: '' };
  const hidden = new Set(['id', titleKey, node.valueKey, node.iconKey, node.doneKey]);
  const rest = Object.entries(o)
    .filter(([k, v]) => !hidden.has(k) && v != null && v !== '' && typeof v !== 'object')
    .map(([k, v]) => `${k}: ${typeof v === 'boolean' ? (v ? '✓' : '✗') : String(v)}`)
    .join(' · ');
  return title ? { title, subtitle: rest } : { title: rest, subtitle: '' };
}

export function ListWidget({ node, ctx, style }: WidgetProps<'list'>) {
  const { theme } = ctx;
  const raw = ctx.state[node.bind];
  const items = Array.isArray(raw) ? raw : [];
  if (items.length === 0) {
    // Un testo vuoto vuol dire "non mostrare nulla", non "lascia un buco".
    if (node.emptyText !== undefined && !node.emptyText.trim()) return null;
    return (
      <View style={[{ alignItems: 'center', gap: 10, paddingVertical: 28, paddingHorizontal: 16 }, style]}>
        <Ionicons name="file-tray-outline" size={34} color={theme.primary} />
        <Text style={{ color: theme.muted, fontSize: 16, lineHeight: 22, textAlign: 'center' }}>{node.emptyText ?? '—'}</Text>
      </View>
    );
  }
  return (
    <View style={[{ gap: 8 }, style]}>
      {items.map((item, index) => {
        const o = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const { title, subtitle } = describeItem(item, node);
        const done = node.doneKey ? Boolean(o[node.doneKey]) : false;
        const input = { item, index, id: o.id };
        const run = (action: string) => void ctx.onButton(action, input);
        const rowAction = node.itemAction ?? node.toggleAction;
        return (
          <View
            key={o.id != null ? String(o.id) : index}
            style={{ flexDirection: 'row', alignItems: 'center', minHeight: 62, paddingHorizontal: 16, borderRadius: 20, backgroundColor: mix(theme.surface, theme.bg, 0.4) }}
          >
            {node.doneKey ? (
              <Pressable
                disabled={!node.toggleAction}
                onPress={() => node.toggleAction && run(node.toggleAction)}
                accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={title}
                style={{ width: 44, height: 48, justifyContent: 'center' }}
              >
                <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={28} color={done ? theme.primary : theme.muted} />
              </Pressable>
            ) : node.iconKey ? (
              <View style={{ width: 44 }}>
                <Ionicons name={safeIcon(o[node.iconKey], 'ellipse')} size={24} color={theme.primary} />
              </View>
            ) : null}
            <Pressable
              disabled={!rowAction}
              onPress={() => rowAction && run(rowAction)}
              style={({ pressed }) => ({ flex: 1, paddingVertical: 10, gap: 2, opacity: pressed ? 0.6 : 1 })}
            >
              <Text style={{ color: done ? theme.muted : theme.text, fontSize: 17, fontWeight: '700', textDecorationLine: done ? 'line-through' : 'none' }}>
                {title}
              </Text>
              {subtitle ? <Text style={{ color: theme.muted, fontSize: 14 }}>{subtitle}</Text> : null}
            </Pressable>
            {node.valueKey && o[node.valueKey] != null ? (
              <Text style={{ color: theme.text, fontSize: 19, fontWeight: '900', letterSpacing: -0.4, paddingLeft: 10, fontVariant: ['tabular-nums'] }}>{String(o[node.valueKey])}</Text>
            ) : null}
            {node.deleteAction ? (
              <Pressable
                onPress={() => run(node.deleteAction!)}
                accessibilityRole="button" accessibilityLabel={`✕ ${title}`}
                style={{ width: 44, height: 48, alignItems: 'flex-end', justifyContent: 'center' }}
              >
                <Ionicons name="close" size={20} color={theme.muted} />
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/** Fotocamera frontale dal vivo: la cornice bianca illumina il viso. */
export function MirrorWidget({ style, allowed }: { style: ViewStyle; allowed: boolean }) {
  const [permission, request] = useCameraPermissions();
  useEffect(() => { if (allowed && permission && !permission.granted && permission.canAskAgain) void request(); }, [allowed, permission, request]);
  return (
    <View style={[{ backgroundColor: '#fff', padding: 26, borderRadius: 28, marginVertical: 4 }, style]}>
      <View style={{ height: 420, borderRadius: 16, overflow: 'hidden', backgroundColor: '#ddd', alignItems: 'center', justifyContent: 'center' }}>
        {allowed && permission?.granted ? <CameraView facing="front" mirror style={{ width: '100%', height: '100%' }} /> : <Ionicons name="camera-outline" size={48} color="#777" />}
      </View>
    </View>
  );
}
