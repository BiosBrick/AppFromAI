import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { Proposal } from '../ai/proposal';
import { useI18n } from '../i18n/useI18n';
import { Button, Chip, inputStyle } from '../ui/kit';
import { Press, Rise, Stage } from '../ui/motion';
import { C, DISPLAY, R, colorFor } from '../ui/theme';

type Props = {
  /** `null` mentre l'AI sta ancora leggendo la richiesta. */
  proposal: Proposal | null;
  visible: boolean;
  busy: boolean;
  request: string;
  onConfirm: (points: string[]) => void;
  /** Correzione scritta dall'utente, con i punti così come li ha lasciati. */
  onChange: (change: string, points: string[]) => void;
  onCancel: () => void;
};

/** "Farò così: va bene?" Prima di costruire, l'utente vede cosa è stato capito e lo corregge. */
export function ProposalScreen({ proposal, visible, busy, request, onConfirm, onChange, onCancel }: Props) {
  const { x } = useI18n();
  const [off, setOff] = useState<string[]>([]);
  const [added, setAdded] = useState<string[]>([]);
  const [change, setChange] = useState('');
  useEffect(() => { setOff([]); setAdded([]); setChange(''); }, [proposal]);

  const points = [...(proposal?.points ?? []).filter((p) => !off.includes(p)), ...added];
  const flip = (all: string[], item: string) => (all.includes(item) ? all.filter((i) => i !== item) : [...all, item]);
  const asking = change.trim().length > 0;

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onCancel} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stage color={colorFor(request)} style={{ bottom: '35%' }} />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={s.root} behavior="padding">
          {!proposal ? (
            <View style={s.wait} accessibilityLiveRegion="polite">
              <ActivityIndicator size="large" color={C.primary} />
              <Text style={[s.title, { textAlign: 'center' }]}>{x.proposal.reading}</Text>
              <Text numberOfLines={4} style={s.quote}>{request}</Text>
            </View>
          ) : (
            <ScrollView contentContainerStyle={{ gap: 24, paddingTop: 12, paddingBottom: 12 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View style={{ gap: 8 }}>
                <Text accessibilityRole="header" style={s.title}>{proposal.points.length > 0 ? x.proposal.title(proposal.name) : x.proposal.impossible}</Text>
                {proposal.points.length > 0 ? <Text style={s.hint}>{x.proposal.hint}</Text> : null}
              </View>

              {proposal.points.length > 0 ? (
                <View style={s.card}>
                  {proposal.points.map((p, i) => {
                    const on = !off.includes(p);
                    return (
                      <Rise key={p} delay={i * 60}>
                        <Press accessibilityRole="checkbox" accessibilityState={{ checked: on }} disabled={busy} onPress={() => setOff(flip(off, p))} style={[s.point, !on && { backgroundColor: 'rgba(10,10,13,0.5)' }]}>
                          <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={on ? C.text : '#e4e4ec'} />
                          <Text style={[s.pointText, !on && { color: '#e4e4ec', textDecorationLine: 'line-through' }]}>{p}</Text>
                        </Press>
                      </Rise>
                    );
                  })}
                </View>
              ) : null}

              {proposal.cannot.length > 0 ? (
                <View style={s.card}>
                  {proposal.cannot.map((c) => (
                    <View key={c.words} style={[s.point, { backgroundColor: '#3a2c0c' }]}>
                      <Ionicons name="alert-circle" size={26} color={C.warning} />
                      <Text style={s.pointText}>{`«${c.words}»: ${x.proposal.limits[c.limit]}`}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {proposal.ideas.length > 0 ? (
                <View style={{ gap: 10 }}>
                  <Text style={s.section}>{x.proposal.ideas}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {proposal.ideas.map((i) => <Chip key={i} label={i} icon={added.includes(i) ? 'checkmark' : 'add'} on={added.includes(i)} onPress={() => setAdded(flip(added, i))} />)}
                  </View>
                </View>
              ) : null}
            </ScrollView>
          )}

          <View style={{ gap: 12, paddingBottom: 12 }}>
            {proposal ? (
              <>
                <Text style={s.more}>{x.proposal.more}</Text>
                <TextInput
                  accessibilityLabel={x.proposal.more} multiline editable={!busy} value={change} onChangeText={setChange}
                  placeholder={x.proposal.placeholder} placeholderTextColor={C.muted}
                  style={[inputStyle, { maxHeight: 130, textAlignVertical: 'top' }]}
                />
              </>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button label={x.cancel} kind="secondary" onPress={onCancel} style={proposal ? null : { flex: 1 }} />
              {proposal ? (
                <Button
                  label={asking ? x.proposal.update : x.proposal.confirm} icon={asking ? 'refresh' : 'sparkles'} busy={busy}
                  disabled={!asking && points.length === 0} style={{ flex: 1 }}
                  onPress={() => (asking ? onChange(change.trim(), points) : onConfirm(points))}
                />
              ) : null}
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 20, paddingVertical: 16, gap: 14, width: '100%', maxWidth: 560, alignSelf: 'center' },
  wait: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  title: { ...DISPLAY, fontSize: 38, lineHeight: 41, letterSpacing: -1.5 },
  quote: { color: '#e4e4ec', fontSize: 18, lineHeight: 26, textAlign: 'center' },
  hint: { color: '#e4e4ec', fontSize: 16, lineHeight: 23 },
  section: { color: C.text, fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  more: { color: C.text, fontSize: 17, fontWeight: '700' },
  card: { gap: 8 },
  point: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14, minHeight: 58, borderRadius: R.md, backgroundColor: 'rgba(255,255,255,0.1)' },
  pointText: { flex: 1, color: C.text, fontSize: 17, lineHeight: 23, fontWeight: '500' },
});
