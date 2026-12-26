import { Tabs } from 'expo-router';
import { useI18n } from '../../src/i18n/useI18n';
import { TabBar } from '../../src/ui/TabBar';
import { C } from '../../src/ui/theme';

export default function TabLayout() {
  const { t } = useI18n();
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }}>
      <Tabs.Screen name="index" options={{ title: t.tabGenerate }} />
      <Tabs.Screen name="modules" options={{ title: t.tabModules }} />
      <Tabs.Screen name="settings" options={{ title: t.tabSettings }} />
    </Tabs>
  );
}
