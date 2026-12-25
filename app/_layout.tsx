import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PROVIDERS } from '../src/components/ProviderForm';
import { CameraCaptureModalHost } from '../src/renderer/CameraCaptureModal';
import { QrScanModalHost } from '../src/renderer/QrScanModal';
import { TorchHost } from '../src/renderer/TorchHost';
import { SettingsProvider } from '../src/settings/SettingsContext';
import { C } from '../src/ui/theme';

export default function RootLayout() {
  return (
    <SettingsProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: C.bg },
          headerTintColor: C.text,
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: C.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="module/[id]" options={{ title: '' }} />
        <Stack.Screen name="settings/claude" options={{ title: PROVIDERS.claude.name }} />
        <Stack.Screen name="settings/openai" options={{ title: PROVIDERS.openai.name }} />
        <Stack.Screen name="settings/ollama" options={{ title: PROVIDERS.ollama.name }} />
      </Stack>
      <CameraCaptureModalHost />
      <QrScanModalHost />
      <TorchHost />
    </SettingsProvider>
  );
}
