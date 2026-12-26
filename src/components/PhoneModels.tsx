import { Alert, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PHONE_MODELS, type PhoneModelId } from '../ai/phone';
import { useI18n } from '../i18n/useI18n';
import { phoneDownloads, usePhoneModels } from '../settings/phoneDownloads';
import { useSettings } from '../settings/SettingsContext';
import { Button } from '../ui/kit';
import { C, R } from '../ui/theme';

const gb = (bytes: number, comma: boolean) => `${(bytes / 1e9).toFixed(1).replace('.', comma ? ',' : '.')} GB`;

/** Scaricare, scegliere ed eliminare i modelli che girano sul telefono. */
export function PhoneModels() {
  const { x, lang } = useI18n();
  const { settings, updateSettings } = useSettings();
  const { supported, items } = usePhoneModels();
  const p = x.phone;
  const size = (bytes: number) => gb(bytes, lang !== 'en');
  const use = (id: PhoneModelId) => updateSettings({ phoneModel: id });

  const busy = Object.values(items).some((i) => i.state === 'loading');
  // Finito lo scaricamento si usa subito, ma senza togliere il posto a un modello già scelto.
  const download = (id: PhoneModelId) => void phoneDownloads.start(id, () => updateSettings((now) => (now.phoneModel ? {} : { phoneModel: id })));
  const remove = (id: PhoneModelId) =>
    Alert.alert(p.removeTitle(PHONE_MODELS[id].name), p.removeBody, [
      { text: x.cancel, style: 'cancel' },
      {
        text: p.remove, style: 'destructive',
        onPress: () => {
          const other: PhoneModelId = id === 'e2b' ? 'e4b' : 'e2b';
          updateSettings((now) => (now.phoneModel === id ? { phoneModel: items[other].state === 'ready' ? other : '' } : {}));
          void phoneDownloads.remove(id);
        },
      },
    ]);

  return (
    <View style={{ gap: 12 }}>
        {(['e2b', 'e4b'] as const).map((id) => {
          const model = PHONE_MODELS[id];
          const item = items[id];
          const inUse = settings.phoneModel === id && item.state === 'ready';
          const share = Math.min(1, item.bytes / model.bytes);
          return (
            <View key={id} style={[s.card, inUse && { borderColor: C.success }]}>
              <View style={{ gap: 4 }}>
                <Text accessibilityRole="header" style={s.name}>{model.name}</Text>
                <Text style={s.hint}>{p.about[id]}</Text>
                <Text style={s.hint}>{p.needs(size(model.bytes), model.ramGb)}</Text>
              </View>

              {item.state === 'loading' || item.state === 'part' ? (
                <View style={{ gap: 6 }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}>
                  <View style={s.track}><View style={[s.fill, { width: `${share * 100}%` }]} /></View>
                  <Text style={s.hint}>{`${Math.floor(share * 100)}% · ${size(item.bytes)} / ${size(model.bytes)}`}</Text>
                  {item.state === 'loading' ? <Text style={s.hint}>{p.keepOpen}</Text> : null}
                </View>
              ) : null}
              {item.error ? <Text accessibilityLiveRegion="polite" style={[s.hint, { color: C.error }]}>{x.errors[item.error]}</Text> : null}

              {item.state === 'none' ? <Button label={p.download} icon="download-outline" disabled={!supported || busy} onPress={() => download(id)} /> : null}
              {item.state === 'part' ? <Button label={p.resume} icon="download-outline" disabled={!supported || busy} onPress={() => download(id)} /> : null}
              {item.state === 'loading' ? <Button label={p.pause} icon="pause" kind="secondary" onPress={() => void phoneDownloads.pause(id)} /> : null}
              {item.state === 'ready' && inUse ? (
                <View style={s.active}>
                  <Ionicons name="checkmark-circle" size={20} color={C.success} />
                  <Text style={{ color: C.success, fontSize: 16, fontWeight: '600' }}>{x.active}</Text>
                </View>
              ) : null}
              {item.state === 'ready' && !inUse ? <Button label={x.use(model.name)} disabled={!supported} onPress={() => use(id)} /> : null}
              {item.state === 'ready' || item.state === 'part' ? <Button label={p.remove} icon="trash-outline" kind="plain" onPress={() => remove(id)} /> : null}
            </View>
          );
        })}
        <Text style={[s.hint, { paddingHorizontal: 4 }]}>{p.note}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { gap: 16, padding: 20, borderRadius: R.lg, borderWidth: 2, borderColor: C.surface, backgroundColor: C.surface },
  name: { color: C.text, fontSize: 24, fontWeight: '900', letterSpacing: -0.7 },
  hint: { color: C.muted, fontSize: 15, lineHeight: 21 },
  track: { height: 12, borderRadius: 6, backgroundColor: C.border, overflow: 'hidden' },
  fill: { height: 12, borderRadius: 6, backgroundColor: C.primary },
  active: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 50 },
});
