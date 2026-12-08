import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastProvider } from '@/components/toast';
import { AuthProvider, useAuth } from '@/lib/auth';
import { LangProvider, useLang } from '@/lib/i18n';
import { colors } from '@/theme';

// Keep the splash until the saved language and session are read, so the first screen is in the right language.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <LangProvider>
        <AuthProvider>
          <ToastProvider>
            <StatusBar style="dark" />
            <AppStack />
          </ToastProvider>
        </AuthProvider>
      </LangProvider>
    </SafeAreaProvider>
  );
}

function AppStack() {
  const { t, ready: langReady } = useLang();
  const { ready: authReady } = useAuth();
  const ready = langReady && authReady;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return null;
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.slate900,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.white },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.slate50 },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ title: t('auth.title'), presentation: 'modal' }} />
      <Stack.Screen name="p/[id]" options={{ title: '' }} />
      <Stack.Screen name="b/[slug]" options={{ title: '' }} />
      <Stack.Screen name="identify" options={{ title: t('ai.identifyTitle') }} />
      <Stack.Screen name="requests/index" options={{ title: t('me.requests') }} />
      <Stack.Screen name="requests/new" options={{ title: t('requests.new') }} />
      <Stack.Screen name="requests/[id]" options={{ title: '' }} />
      <Stack.Screen name="me/bookings" options={{ title: t('me.bookings') }} />
      <Stack.Screen name="me/orders" options={{ title: t('me.orders') }} />
      <Stack.Screen name="me/notifications" options={{ title: t('me.notifications') }} />
      <Stack.Screen name="me/vehicles" options={{ title: t('me.vehicles') }} />
      <Stack.Screen name="seller/[id]/index" options={{ title: t('biz.dashboard') }} />
      <Stack.Screen name="seller/[id]/new-listing" options={{ title: t('biz.newListing') }} />
      <Stack.Screen name="seller/[id]/listings" options={{ title: t('biz.listings') }} />
      <Stack.Screen name="seller/[id]/orders" options={{ title: t('biz.orders') }} />
      <Stack.Screen name="seller/[id]/bookings" options={{ title: t('biz.bookings') }} />
      <Stack.Screen name="seller/[id]/requests" options={{ title: t('requests.feed') }} />
      <Stack.Screen name="seller/[id]/edit/[listingId]" options={{ title: t('action.edit') }} />
      <Stack.Screen name="seller/new" options={{ title: t('biz.create') }} />
      <Stack.Screen name="+not-found" options={{ title: '' }} />
    </Stack>
  );
}
