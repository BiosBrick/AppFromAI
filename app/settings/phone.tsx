import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackToSettings } from '../../src/components/BackToSettings';
import { PhoneModels } from '../../src/components/PhoneModels';
import { useAiStatus } from '../../src/settings/useAiStatus';
import { useSettings } from '../../src/settings/SettingsContext';
import { C } from '../../src/ui/theme';

/** Gli stessi modelli delle impostazioni, raggiungibili da un errore senza perdere la schermata di partenza. */
export default function PhoneSettings() {
  const { settings, ready } = useSettings();
  const { text } = useAiStatus();
  if (ready && settings.provider !== 'phone') return <BackToSettings />;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={s.scroll}>
        <Text style={s.text}>{text}</Text>
        <PhoneModels />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  scroll: { padding: 20, gap: 16, paddingBottom: 40, width: '100%', maxWidth: 600, alignSelf: 'center' },
  text: { color: C.text, fontSize: 16, lineHeight: 23 },
});
