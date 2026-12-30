import {
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  useFonts,
} from '@expo-google-fonts/manrope';
import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ErrorBoundary } from '@/components/ui/error-boundary';
import { OfflineBanner } from '@/components/ui/offline-banner';
import { OfflineSyncBridge } from '@/components/ui/offline-sync-bridge';
import { SheetPortalProvider } from '@/components/ui/sheet-modal';
import { ToastProvider } from '@/components/ui/toast';
import { usePalette } from '@/hooks/use-palette';
import { AppLockProvider } from '@/lib/app-lock';
import { AuthProvider, useAuth } from '@/lib/auth';
import { PreferencesProvider, usePreferences } from '@/lib/preferences';
import { queryClient } from '@/lib/query-client';

SplashScreen.preventAutoHideAsync();

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { session, isLoading, isRecoveringPassword } = useAuth();
  const palette = usePalette();
  const { resolvedScheme } = usePreferences();
  const isSignedIn = Boolean(session) && !isRecoveringPassword;
  const ready = fontsReady && !isLoading;

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => { });
    }
  }, [ready]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(palette.background).catch(() => { });
  }, [palette.background]);

  if (!ready) {
    return (
      <View style={[styles.loader, { backgroundColor: palette.background }]}>
        <ActivityIndicator size="large" color={palette.accent} />
      </View>
    );
  }

  return (
    <ThemeProvider value={resolvedScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar style={resolvedScheme === 'dark' ? 'light' : 'dark'} />
      <View style={[styles.root, { backgroundColor: palette.background }]}>
        <OfflineBanner />
        <AppLockProvider active={isSignedIn}>
          <ToastProvider>
            <OfflineSyncBridge />
            <SheetPortalProvider>
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: palette.background },
                }}>
                <Stack.Protected guard={!isSignedIn}>
                  <Stack.Screen name="(auth)" />
                </Stack.Protected>
                <Stack.Protected guard={isSignedIn}>
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen name="tools" />
                </Stack.Protected>
              </Stack>
            </SheetPortalProvider>
          </ToastProvider>
        </AppLockProvider>
      </View>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  return (
    <ErrorBoundary fallbackTitle="Personal Toolbox hit an error">
      <PreferencesProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <RootNavigator fontsReady={fontsLoaded || Boolean(fontError)} />
          </AuthProvider>
        </QueryClientProvider>
      </PreferencesProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
