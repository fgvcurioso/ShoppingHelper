import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { useTheme } from '../../src/ui/theme';

const icon = (name: ComponentProps<typeof Ionicons>['name']) =>
  ({ color, size }: { color: any; size: number }) => <Ionicons name={name} color={color} size={size} />;

export default function TabLayout() {
  const t = useTheme();
  return (
    <Tabs screenOptions={{
      sceneStyle: { backgroundColor: t.bg },
      headerStyle: { backgroundColor: t.bg }, headerTintColor: t.ink, headerShadowVisible: false,
      headerTitleStyle: { fontSize: 24, fontWeight: '700' }, headerTitleAlign: 'left',
      tabBarStyle: { backgroundColor: t.surface, borderTopColor: t.line },
      tabBarActiveTintColor: t.accent, tabBarInactiveTintColor: t.muted,
    }}>
      <Tabs.Screen name="index" options={{ title: 'Lists', tabBarIcon: icon('cart-outline') }} />
      <Tabs.Screen name="prices" options={{ title: 'Prices', tabBarIcon: icon('pricetag-outline') }} />
      <Tabs.Screen name="stores" options={{ title: 'Stores', tabBarIcon: icon('storefront-outline') }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icon('settings-outline') }} />
    </Tabs>
  );
}
