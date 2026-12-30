import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { usePalette } from '@/hooks/use-palette';

const LOCK_ENABLED_KEY = 'toolbox_app_lock_enabled';

type AppLockContextValue = {
  enabled: boolean;
  setEnabled: (next: boolean) => Promise<boolean>;
};

const AppLockContext = createContext<AppLockContextValue | null>(null);

export function AppLockProvider({
  active,
  children,
}: {
  active: boolean;
  children: ReactNode;
}) {
  const palette = usePalette();
  const [enabled, setEnabledState] = useState(false);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    AsyncStorage.getItem(LOCK_ENABLED_KEY).then((val) => {
      const isEnabled = val === 'true';
      setEnabledState(isEnabled);
      if (isEnabled && active) setLocked(true);
    });
  }, [active]);

  useEffect(() => {
    if (!enabled || !active || Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        setLocked(true);
      }
    });
    return () => sub.remove();
  }, [enabled, active]);

  async function authenticate(): Promise<boolean> {
    if (Platform.OS === 'web') return true;
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    if (!hasHardware || !enrolled) return false;

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock Personal Toolbox',
      fallbackLabel: 'Use passcode',
      disableDeviceFallback: false,
    });
    if (result.success) {
      setLocked(false);
    }
    return result.success;
  }

  async function setEnabled(next: boolean): Promise<boolean> {
    if (Platform.OS === 'web') return false;
    if (next) {
      const ok = await authenticate();
      if (!ok) return false;
    }
    await AsyncStorage.setItem(LOCK_ENABLED_KEY, next ? 'true' : 'false');
    setEnabledState(next);
    if (!next) setLocked(false);
    return true;
  }

  return (
    <AppLockContext.Provider value={{ enabled, setEnabled }}>
      {children}
      {active && enabled && locked ? (
        <View style={[styles.overlay, { backgroundColor: palette.background }]}>
          <View style={[styles.iconBox, { backgroundColor: palette.accentSoft }]}>
            <Ionicons name="lock-closed" size={30} color={palette.accent} />
          </View>
          <Text style={[styles.title, { color: palette.text }]}>App locked</Text>
          <Text style={[styles.sub, { color: palette.textSecondary }]}>
            Verify your fingerprint or passcode to continue. Screen lock does not encrypt stored
            files.
          </Text>
          <AppButton title="Unlock" onPress={authenticate} style={styles.btn} />
        </View>
      ) : null}
    </AppLockContext.Provider>
  );
}

export function useAppLock() {
  const ctx = useContext(AppLockContext);
  if (!ctx) throw new Error('useAppLock must be used inside AppLockProvider');
  return ctx;
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 12,
    zIndex: 999,
  },
  iconBox: {
    width: 66,
    height: 66,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
  },
  sub: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 280,
  },
  btn: {
    marginTop: 10,
    minWidth: 160,
  },
});
