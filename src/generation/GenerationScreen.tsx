import { useEffect, useRef, useState } from 'react';
import { Animated, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { GenerationProgress } from '../ai/aiClient';
import type { BlueprintNode } from '../ai/parseResponse';
import { useI18n } from '../i18n/useI18n';
import { AppIcon } from '../ui/AppIcon';
import { Button } from '../ui/kit';
import { C, R, colorFor } from '../ui/theme';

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
  const color = colorFor(blueprint.name ?? 'app', blueprint.color);

  useEffect(() => {
    const id = setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const current = phase === 'repairing' ? (blueprint.codeChars > 0 ? 2 : 1) : PHASES.indexOf(phase);

  return (
    <SafeAreaView style={s.root}>
      <View style={s.phone}>
        <View style={s.phoneHead}>
          {blueprint.name ? (
            <Appear key="icon"><AppIcon id={blueprint.name} icon={blueprint.icon} color={blueprint.color} size={40} /></Appear>
          ) : (
            <Pulse style={{ width: 40, height: 40, borderRadius: 11 }} />
          )}
          <Text numberOfLines={blueprint.name ? 1 : 2} style={blueprint.name ? s.appName : s.request}>{blueprint.name ?? prompt}</Text>
        </View>
        <ScrollView
          ref={scroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: 10, padding: 16, paddingTop: 4 }}
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        >
          {blueprint.nodes.length === 0
            ? [88, 52, 52, 120].map((h, i) => <Pulse key={i} delay={i * 160} style={{ height: h, borderRadius: 14 }} />)
            : blueprint.nodes.slice(0, 40).map((n, i) => (
                <Appear key={i}><GhostNode node={n} color={color} /></Appear>
              ))}
        </ScrollView>
      </View>

      <View style={s.steps} accessibilityLiveRegion="polite">
        {PHASES.map((p, i) => {
          const state = i < current ? 'done' : i === current ? 'now' : 'next';
          return (
            <View key={p} style={s.step}>
              <Ionicons
                name={state === 'done' ? 'checkmark-circle' : state === 'now' ? 'ellipse' : 'ellipse-outline'}
                size={state === 'now' ? 14 : 18}
                color={state === 'done' ? C.success : state === 'now' ? C.primary : C.border}
                style={{ width: 20, textAlign: 'center' }}
              />
              <Text style={{ flex: 1, fontSize: 16, color: state === 'next' ? C.faint : C.text, fontWeight: state === 'now' ? '700' : '400' }}>{x.phases[p]}</Text>
              {state === 'now' ? <Text style={s.time}>{seconds}s</Text> : null}
            </View>
          );
        })}
      </View>

      <Text style={[s.note, attempt > 1 && { color: C.warning }]}>{attempt > 1 ? x.repairing(attempt) : x.longWait}</Text>
      <Button label={x.cancel} kind="secondary" onPress={onCancel} />
    </SafeAreaView>
  );
}

function GhostNode({ node, color }: { node: BlueprintNode; color: string }) {
  const label = node.label.replace(/\{\{.*?\}\}/g, '…');
  switch (node.type) {
    case 'text':
      return <Text numberOfLines={2} style={{ color: C.text, fontSize: 16, fontWeight: '600' }}>{label || '…'}</Text>;
    case 'button':
      return (
        <View style={[s.ghost, { backgroundColor: color, borderColor: color, alignItems: 'center' }]}>
          <Text numberOfLines={1} style={{ color: '#ffffff', fontWeight: '700', fontSize: 15 }}>{label || '…'}</Text>
        </View>
      );
    case 'chart':
      return (
        <View style={[s.ghost, s.bars]}>
          {[0.4, 0.7, 0.5, 0.9, 0.65, 0.8].map((h, i) => <View key={i} style={{ flex: 1, height: 60 * h, borderRadius: 5, backgroundColor: color, opacity: 0.4 + h / 2 }} />)}
        </View>
      );
    case 'webGame':
      return (
        <View style={[s.ghost, { height: 220, alignItems: 'center', justifyContent: 'center' }]}>
          <Ionicons name="game-controller" size={64} color={color} />
        </View>
      );
    default: {
      const icon = ({ list: 'list', image: 'image-outline', slider: 'options-outline', switch: 'toggle', select: 'chevron-down', progress: 'pie-chart-outline', stat: 'stats-chart', audioRecorder: 'mic', qrScanner: 'qr-code', gamepad: 'game-controller' } as const)[node.type as 'list'];
      return (
        <View style={[s.ghost, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
          <Text numberOfLines={1} style={{ flex: 1, color: C.muted, fontSize: 15 }}>{label || ' '}</Text>
          {icon ? <Ionicons name={icon} size={18} color={C.faint} /> : null}
        </View>
      );
    }
  }
}

function Appear({ children }: { children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 280, useNativeDriver: true }).start(); }, [v]);
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>{children}</Animated.View>;
}

function Pulse({ style, delay = 0 }: { style: object; delay?: number }) {
  const v = useRef(new Animated.Value(0.35)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 0.9, duration: 700, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.35, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [v, delay]);
  return <Animated.View style={[{ backgroundColor: C.raised, opacity: v }, style]} />;
}

const s = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 24, paddingVertical: 16, gap: 18, width: '100%', maxWidth: 560, alignSelf: 'center' },
  phone: { flex: 1, backgroundColor: C.surface, borderRadius: 32, borderWidth: 6, borderColor: C.raised, overflow: 'hidden' },
  phoneHead: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  appName: { flex: 1, color: C.text, fontSize: 21, fontWeight: '800' },
  request: { flex: 1, color: C.muted, fontSize: 14, lineHeight: 19 },
  ghost: { borderRadius: 13, borderWidth: 1, borderColor: C.border, backgroundColor: C.raised, padding: 13, minHeight: 46, justifyContent: 'center' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 90 },
  steps: { gap: 10 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  time: { color: C.muted, fontSize: 15, fontVariant: ['tabular-nums'] },
  note: { color: C.muted, fontSize: 14, lineHeight: 20 },
});
