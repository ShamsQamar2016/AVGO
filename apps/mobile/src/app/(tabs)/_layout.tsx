import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLang } from '@/lib/i18n';
import { colors } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

function icon(active: IconName, inactive: IconName) {
  return ({ focused, color, size }: { focused: boolean; color: ColorValue; size: number }) => (
    <Ionicons name={focused ? active : inactive} size={size} color={typeof color === 'string' ? color : undefined} />
  );
}

export default function TabsLayout() {
  const { t } = useLang();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.brand600,
        tabBarInactiveTintColor: colors.slate500,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        // The default 49pt bar clips the 11pt labels' descenders; a custom height must include the inset itself.
        tabBarStyle: { borderTopColor: colors.slate200, backgroundColor: colors.white, height: 56 + insets.bottom },
        headerTitleStyle: { fontWeight: '800', fontSize: 20 },
        headerTitleAlign: 'left',
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.white },
        sceneStyle: { backgroundColor: colors.slate50 },
        // Android: the keyboard would push the tab bar above it in the chat.
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('nav.home'), headerShown: false, tabBarIcon: icon('home', 'home-outline') }} />
      <Tabs.Screen name="services" options={{ title: t('nav.services'), tabBarIcon: icon('construct', 'construct-outline') }} />
      <Tabs.Screen name="parts" options={{ title: t('nav.partsShort'), headerTitle: t('nav.parts'), tabBarIcon: icon('cube', 'cube-outline') }} />
      <Tabs.Screen name="ai" options={{ title: t('nav.assistantShort'), headerShown: false, tabBarIcon: icon('sparkles', 'sparkles-outline') }} />
      <Tabs.Screen name="me" options={{ title: t('nav.profile'), tabBarIcon: icon('person-circle', 'person-circle-outline') }} />
    </Tabs>
  );
}
