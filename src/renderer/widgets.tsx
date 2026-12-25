import { useRef, useState } from 'react';
import { PanResponder, Pressable, Switch, Text, View, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Path } from 'react-native-svg';
import type { ChartPoint, UiNode } from '../types/uiNodes';
import { safeIcon } from '../ui/AppIcon';
import { readableOn } from '../ui/theme';
import type { RenderCtx, ResolvedTheme } from './components';

type NodeOf<T extends UiNode['type']> = Extract<UiNode, { type: T }>;
type WidgetProps<T extends UiNode['type']> = { node: NodeOf<T>; ctx: RenderCtx; style: ViewStyle };

const CHART_COLORS = ['#7c6cff', '#22c1a4', '#ffb03a', '#ef5f86', '#38a7f0', '#a3d14b', '#d078f2', '#ff8052'];

const toNumber = (v: unknown, fallback = 0) => {
  const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

function formatNumber(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** Sostituisce {{chiave}} con il valore di stato. */
export function interpolate(text: string, state: Record<string, unknown>): string {
  return text.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_, key: string) => {
    const v = state[key];
    if (v == null) return '';
    return typeof v === 'number' ? formatNumber(v) : typeof v === 'object' ? '' : String(v);
  });
}

function Label({ children, theme }: { children: string; theme: ResolvedTheme }) {
  return <Text style={{ color: theme.muted, fontSize: 14, fontWeight: '600' }}>{children}</Text>;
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
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Label theme={ctx.theme}>{node.label ?? ''}</Label>
        <Text style={{ color: ctx.theme.text, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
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
        <View pointerEvents="none" style={{ height: 8, borderRadius: 4, backgroundColor: ctx.theme.border }}>
          <View style={{ width: `${ratio * 100}%`, height: 8, borderRadius: 4, backgroundColor: ctx.theme.primary }} />
        </View>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute', left: `${ratio * 100}%`, marginLeft: -13, width: 26, height: 26, borderRadius: 13,
            backgroundColor: '#ffffff', borderWidth: 3, borderColor: ctx.theme.primary,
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
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => {
                ctx.setState({ [node.bind]: o.value });
                if (node.action) void ctx.onButton(node.action, { value: o.value });
              }}
              style={({ pressed }) => ({
                paddingHorizontal: 16, minHeight: 44, justifyContent: 'center', borderRadius: 22, borderWidth: 1,
                backgroundColor: on ? ctx.theme.primary : ctx.theme.surface,
                borderColor: on ? ctx.theme.primary : ctx.theme.border,
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Text style={{ color: on ? readableOn(ctx.theme.primary) : ctx.theme.text, fontSize: 15, fontWeight: on ? '700' : '500' }}>
                {o.label}
              </Text>
            </Pressable>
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
    const stroke = Math.max(6, size * 0.075);
    const r = (size - stroke) / 2;
    const len = 2 * Math.PI * r;
    return (
      <View
        style={[{ alignSelf: 'center', width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}
        accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={a11y}
      >
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={ctx.theme.border} strokeWidth={stroke} fill="none" />
          {ratio > 0 ? (
            <Circle
              cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
              strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - ratio)}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          ) : null}
        </Svg>
        <Text
          numberOfLines={2} adjustsFontSizeToFit
          style={{ color: ctx.theme.text, fontSize: size * 0.18, fontWeight: '800', textAlign: 'center', maxWidth: size * 0.7, fontVariant: ['tabular-nums'] }}
        >
          {label || `${Math.round(ratio * 100)}%`}
        </Text>
      </View>
    );
  }
  return (
    <View style={[{ gap: 8 }, style]} accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={a11y}>
      {label ? <Label theme={ctx.theme}>{label}</Label> : null}
      <View style={{ height: 10, borderRadius: 5, backgroundColor: ctx.theme.border, overflow: 'hidden' }}>
        <View style={{ width: `${ratio * 100}%`, height: 10, borderRadius: 5, backgroundColor: color }} />
      </View>
    </View>
  );
}

function toPoints(raw: unknown): ChartPoint[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((p) => {
    if (p && typeof p === 'object') {
      const o = p as Record<string, unknown>;
      return {
        label: String(o.label ?? o.name ?? o.title ?? ''),
        value: toNumber(o.value ?? o.y ?? o.total ?? o.amount),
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
        <Path d={line} stroke={color} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx={x(points.length - 1)} cy={y(points[points.length - 1].value)} r={5} fill={color} />
      </Svg>
    );
  } else if (width > 0) {
    const slot = width / points.length;
    const bar = Math.min(36, slot * 0.64);
    body = (
      <View style={{ height: plot }}>
        {points.map((p, i) => (
          <View
            key={i}
            style={{
              position: 'absolute', left: slot * i + (slot - bar) / 2, width: bar, borderRadius: Math.min(6, bar / 3),
              top: Math.min(y(p.value), y(0)), height: Math.max(2, Math.abs(y(p.value) - y(0))),
              backgroundColor: p.color ?? color,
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
          <Text key={i} numberOfLines={1} style={{ flex: 1, textAlign: 'center', color: theme.muted, fontSize: 11 }}>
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
        { padding: 14, gap: 4, borderRadius: 16, backgroundColor: ctx.theme.surface, borderWidth: 1, borderColor: ctx.theme.border },
        style,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {node.icon ? <Ionicons name={safeIcon(node.icon, 'ellipse')} size={15} color={node.color ?? ctx.theme.primary} /> : null}
        <Text numberOfLines={1} style={{ flex: 1, color: ctx.theme.muted, fontSize: 13, fontWeight: '600' }}>{node.label}</Text>
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: ctx.theme.text, fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
        {value}
        {node.unit ? <Text style={{ fontSize: 15, color: ctx.theme.muted, fontWeight: '600' }}> {node.unit}</Text> : null}
      </Text>
    </View>
  );
}

const PRIMARY_KEYS = ['title', 'name', 'label', 'text', 'description'];

/** Senza chiavi esplicite mostra il primo campo leggibile e il resto come dettaglio. */
function describeItem(item: unknown, node: NodeOf<'list'>): { title: string; subtitle: string } {
  if (item == null || typeof item !== 'object') return { title: String(item ?? ''), subtitle: '' };
  const o = item as Record<string, unknown>;
  const titleKey = node.titleKey ?? PRIMARY_KEYS.find((k) => o[k] != null && o[k] !== '');
  const title = titleKey ? String(o[titleKey] ?? '') : '';
  if (node.subtitleKey) return { title, subtitle: String(o[node.subtitleKey] ?? '') };
  if (node.titleKey) return { title, subtitle: '' };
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
    return (
      <Text style={[{ color: theme.muted, fontSize: 15, textAlign: 'center', paddingVertical: 20 }, style as object]}>
        {node.emptyText ?? '—'}
      </Text>
    );
  }
  return (
    <View style={style}>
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
            style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, borderBottomWidth: index < items.length - 1 ? 1 : 0, borderColor: theme.border }}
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
              <Text style={{ color: done ? theme.muted : theme.text, fontSize: 16, fontWeight: subtitle ? '600' : '500', textDecorationLine: done ? 'line-through' : 'none' }}>
                {title}
              </Text>
              {subtitle ? <Text style={{ color: theme.muted, fontSize: 14 }}>{subtitle}</Text> : null}
            </Pressable>
            {node.valueKey && o[node.valueKey] != null ? (
              <Text style={{ color: theme.text, fontSize: 16, fontWeight: '700', paddingLeft: 10, fontVariant: ['tabular-nums'] }}>{String(o[node.valueKey])}</Text>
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
