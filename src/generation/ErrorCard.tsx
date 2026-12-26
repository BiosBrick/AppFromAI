import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useI18n } from '../i18n/useI18n';
import { useSettings } from '../settings/SettingsContext';
import { Button } from '../ui/kit';
import { C, R } from '../ui/theme';
import type { GenerationError } from './useGeneration';

const FIX_IN_SETTINGS = ['noKey', 'noUrl', 'auth', 'model', 'network', 'phoneEngine', 'phoneModel', 'phoneMemory'];

export function ErrorCard({ error, onRetry, onClose }: { error: GenerationError; onRetry?: () => void; onClose: () => void }) {
  const { x } = useI18n();
  const { settings } = useSettings();
  const router = useRouter();
  const settingsFirst = FIX_IN_SETTINGS.includes(error.code);
  return (
    <View style={s.card} accessibilityLiveRegion="assertive">
      <Text style={s.message}>{error.message}</Text>
      {error.detail ? <Text selectable style={s.detail}>{error.detail}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {settingsFirst ? (
          <Button label={x.openSettings} kind="secondary" onPress={() => { onClose(); router.push(`/settings/${settings.provider}`); }} />
        ) : onRetry ? (
          <Button label={x.retry} kind="secondary" icon="refresh" onPress={onRetry} />
        ) : null}
        <Button label={x.close} kind="plain" onPress={onClose} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.errorSoft, borderRadius: R.lg, padding: 20, gap: 14 },
  message: { color: '#ffd9d9', fontSize: 17, lineHeight: 24, fontWeight: '600' },
  detail: { color: '#e8b0b4', fontSize: 14, lineHeight: 20 },
});
