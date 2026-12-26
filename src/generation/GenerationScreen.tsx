import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { GenerationProgress } from '../ai/aiClient';
import type { BlueprintNode } from '../ai/parseResponse';
import { useI18n } from '../i18n/useI18n';
import { AppIcon } from '../ui/AppIcon';
import { Button } from '../ui/kit';
import { Stage, useReducedMotion } from '../ui/motion';
import { C, DISPLAY, R, colorFor, mix } from '../ui/theme';

const PHASES = ['thinking', 'designing', 'coding', 'testing'] as const;

/** Mostra l'app mentre il modello la scrive: ogni componente compare appena è definito. */
export function GenerationScreen({ progress, prompt, onCancel }: { progress: GenerationProgress | null; prompt: string; onCancel: () => void }) {
  // Durante la dissolvenza di chiusura resta visibile l'ultimo stato.
  const last = useRef<GenerationProgress | null>(null);
  if (progress) last.current = progress;
  return (
    <Modal visible={progress !== null} animationType="fade" onRequestClose={onCancel} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        {last.current ? <Body progress={last.current} prompt={prompt} onCancel={onCancel} /> : null}
      </View>
    </Modal>
  );
}

function Body({ progress, prompt, onCancel }: { progress: GenerationProgress; prompt: string; onCancel: () => void }) {
  const { x } = useI18n();
  const { blueprint, phase, attempt } = progress;
  const [seconds, setSeconds] = useState(0);
  const scroll = useRef<ScrollView>(null);
  // Il colore arriva subito dopo il nome: fino ad allora resta quello della proposta, senza passaggi intermedi.
  const color = colorFor(prompt, blueprint.color);

  useEffect(() => {
    const id = setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const current = phase === 'repairing' ? (blueprint.codeChars > 0 ? 2 : 1) : PHASES.indexOf(phase);

  return (
    <View style={{ flex: 1 }}>
      <Stage color={color} />
      <SafeAreaView style={s.root}>
        <View style={s.head}>
          <Halo>
            {blueprint.name ? (
              <Pop key={blueprint.name}><AppIcon id={blueprint.name} icon={blueprint.icon} color={blueprint.color} size={72} /></Pop>
            ) : (
              <View style={s.seed}><Ionicons name="sparkles" size={34} color="#0a0a0d" /></View>
            )}
          </Halo>
          <Text accessibilityRole="header" numberOfLines={blueprint.name ? 2 : 3} style={blueprint.name ? s.appName : s.request}>{blueprint.name ?? prompt}</Text>
        </View>

        <View style={s.phone}>
          <ScrollView
            ref={scroll}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ gap: 10, padding: 16 }}
            onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
          >
            {blueprint.nodes.length === 0
              ? [92, 56, 56, 124].map((h, i) => <Pulse key={i} delay={i * 160} style={{ height: h, borderRadius: 18 }} />)
              : groupRows(blueprint.nodes.slice(0, 60)).map((group, i) => (
                  <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
                    {group.map((n, j) => <Appear key={j}><GhostNode node={n} color={color} /></Appear>)}
                  </View>
                ))}
          </ScrollView>
        </View>

        <View style={{ gap: 12 }}>
          <View style={s.phase} accessibilityLiveRegion="polite">
            <Text style={s.phaseText}>{x.phases[PHASES[Math.max(0, current)]]}</Text>
          </View>
          <View style={s.track} accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: PHASES.length, now: Math.max(0, current) }}>
            {PHASES.map((p, i) => (
              <View key={p} style={s.segment}>
                {i < current ? <View style={s.full} /> : i === current ? <Pulse style={s.full} color="#ffffff" /> : null}
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <Text style={[s.note, attempt > 1 && !progress.improving && { color: C.warning }]}>{progress.improving ? x.improving : attempt > 1 ? x.repairing(attempt) : x.longWait}</Text>
            <Text style={s.time}>{seconds}s</Text>
          </View>
        </View>
        <Button label={x.cancel} kind="secondary" onPress={onCancel} />
      </SafeAreaView>
    </View>
  );
}

/** Riunisce i componenti che l'app mostrerà affiancati. */
function groupRows(nodes: BlueprintNode[]): BlueprintNode[][] {
  const groups: BlueprintNode[][] = [];
  for (const node of nodes) {
    const last = groups[groups.length - 1];
    if (node.row !== undefined && last?.[0].row === node.row) last.push(node);
    else groups.push([node]);
  }
  return groups;
}

function GhostNode({ node, color }: { node: BlueprintNode; color: string }) {
  const label = node.label.replace(/\{\{.*?\}\}/g, '…');
  switch (node.type) {
    case 'text':
      return <Text numberOfLines={2} style={{ color: C.text, fontSize: 16, fontWeight: '600' }}>{label || '…'}</Text>;
    case 'button':
      return (
        <View style={[s.ghost, { backgroundColor: '#ffffff', alignItems: 'center' }]}>
          <Text numberOfLines={1} style={{ color: '#0a0a0d', fontWeight: '700', fontSize: 15 }}>{label || '…'}</Text>
        </View>
      );
    case 'chart':
      return (
        <View style={[s.ghost, s.bars]}>
          {[0.4, 0.7, 0.5, 0.9, 0.65, 0.8].map((h, i) => <View key={i} style={{ flex: 1, height: 60 * h, borderRadius: 5, backgroundColor: mix(color, '#ffffff', 0.45), opacity: 0.4 + h / 2 }} />)}
        </View>
      );
    case 'webGame':
      return (
        <View style={[s.ghost, { height: 220, alignItems: 'center', justifyContent: 'center' }]}>
          <Ionicons name="game-controller" size={84} color={mix(color, '#ffffff', 0.45)} />
        </View>
      );
    default: {
      const icon = ({ list: 'list', image: 'image-outline', slider: 'options-outline', switch: 'toggle', select: 'chevron-down', progress: 'pie-chart-outline', stat: 'stats-chart', audioRecorder: 'mic', qrScanner: 'qr-code', gamepad: 'game-controller' } as const)[node.type as 'list'];
      return (
        <View style={[s.ghost, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
          <Text numberOfLines={1} style={{ flex: 1, color: '#e4e4ec', fontSize: 15 }}>{label || ' '}</Text>
          {icon ? <Ionicons name={icon} size={18} color="#e4e4ec" /> : null}
        </View>
      );
    }
  }
}

function Appear({ children }: { children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 280, useNativeDriver: true }).start(); }, [v]);
  return <Animated.View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>{children}</Animated.View>;
}

function Pulse({ style, delay = 0, color = 'rgba(255,255,255,0.22)' }: { style: object; delay?: number; color?: string }) {
  const v = useRef(new Animated.Value(0.35)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) { v.setValue(0.8); return; }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 0.9, duration: 700, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.35, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [v, delay, reduced]);
  return <Animated.View style={[{ backgroundColor: color, opacity: v }, style]} />;
}

/** Cerchi che si allargano dall'icona finché l'app non è pronta. */
function Halo({ children }: { children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 2600, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [v, reduced]);
  // Tre cerchi sfasati di un terzo: quando uno svanisce un altro è appena nato.
  return (
    <View style={s.halo}>
      {reduced ? null : [0, 1 / 3, 2 / 3].map((from) => {
        const t = Animated.modulo(Animated.add(v, from), 1);
        return <Animated.View key={from} style={[s.ring, { opacity: t.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.5, 0] }), transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.8, 2.3] }) }] }]} />;
      })}
      {children}
    </View>
  );
}

function Pop({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(reduced ? 1 : 0.4)).current;
  useEffect(() => { Animated.spring(v, { toValue: 1, speed: 10, bounciness: 14, useNativeDriver: true }).start(); }, [v]);
  return <Animated.View style={{ transform: [{ scale: v }] }}>{children}</Animated.View>;
}

const s = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 22, paddingVertical: 14, gap: 20, width: '100%', maxWidth: 560, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 20, minHeight: 104 },
  halo: { width: 76, height: 76, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 72, height: 72, borderRadius: 36, borderWidth: 2, borderColor: '#ffffff' },
  seed: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
  appName: { ...DISPLAY, flex: 1, fontSize: 34, lineHeight: 37 },
  request: { flex: 1, color: C.text, fontSize: 17, lineHeight: 23, fontWeight: '600' },
  phone: { flex: 1, backgroundColor: 'rgba(10,10,13,0.42)', borderRadius: R.xl, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  ghost: { borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.13)', padding: 14, minHeight: 50, justifyContent: 'center' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 94 },
  phase: { minHeight: 32 },
  phaseText: { ...DISPLAY, fontSize: 26, lineHeight: 31, letterSpacing: -0.8 },
  track: { flexDirection: 'row', gap: 6 },
  segment: { flex: 1, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  full: { height: 8, borderRadius: 4, backgroundColor: '#ffffff' },
  time: { color: C.text, fontSize: 15, lineHeight: 21, fontWeight: '700', fontVariant: ['tabular-nums'] },
  note: { flex: 1, color: '#d9d9e2', fontSize: 15, lineHeight: 21 },
});
