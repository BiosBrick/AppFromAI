import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Platform } from 'react-native';
import { useI18n } from '../../src/i18n/useI18n';

const C = { surface: '#1a2236', border: '#2d3f5c', primary: '#6366f1', inactive: '#4d6080' };

export default function TabLayout() {
  const { t } = useI18n();
  return <Tabs screenOptions={{ headerShown: false, tabBarStyle: { backgroundColor: C.surface, borderTopColor: C.border, borderTopWidth: 1, height: Platform.OS === 'ios' ? 82 : 62, paddingBottom: Platform.OS === 'ios' ? 22 : 8, paddingTop: 8 }, tabBarActiveTintColor: C.primary, tabBarInactiveTintColor: C.inactive, tabBarLabelStyle: { fontSize: 10, fontWeight: '600' } }}>
    <Tabs.Screen name="dashboard" options={{ title: 'Dashboard', tabBarIcon: ({ color, size }) => <Ionicons name="speedometer-outline" size={size} color={color} /> }} />
    <Tabs.Screen name="index" options={{ title: t.tabGenerate, tabBarIcon: ({ color, size }) => <Ionicons name="sparkles-outline" size={size} color={color} /> }} />
    <Tabs.Screen name="modules" options={{ title: t.tabModules, tabBarIcon: ({ color, size }) => <Ionicons name="folder-open-outline" size={size} color={color} /> }} />
    <Tabs.Screen name="settings" options={{ title: t.tabSettings, tabBarIcon: ({ color, size }) => <Ionicons name="settings-outline" size={size} color={color} /> }} />
  </Tabs>;
}
