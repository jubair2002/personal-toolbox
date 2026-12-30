import Ionicons from '@expo/vector-icons/Ionicons';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FontFamily, Radius, Spacing, TouchTarget } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';

export type ToastTone = 'default' | 'success' | 'error' | 'warning';

type ToastMessage = {
  id: number;
  message: string;
  tone: ToastTone;
};

type ToastContextValue = {
  show: (message: string, tone?: ToastTone) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  warning: (message: string) => void;
  hide: () => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const counterRef = useRef(0);

  const hide = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const show = useCallback((message: string, tone: ToastTone = 'default') => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    counterRef.current += 1;
    setToast({ id: counterRef.current, message, tone });
    timerRef.current = setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, 2800);
  }, []);

  const success = useCallback((message: string) => show(message, 'success'), [show]);
  const error = useCallback((message: string) => show(message, 'error'), [show]);
  const warning = useCallback((message: string) => show(message, 'warning'), [show]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const iconName: keyof typeof Ionicons.glyphMap =
    toast?.tone === 'success'
      ? 'checkmark-circle'
      : toast?.tone === 'error'
        ? 'alert-circle'
        : toast?.tone === 'warning'
          ? 'warning'
          : 'information-circle';

  const iconColor =
    toast?.tone === 'success'
      ? palette.income
      : toast?.tone === 'error'
        ? palette.expense
        : toast?.tone === 'warning'
          ? palette.warning
          : palette.accent;

  return (
    <ToastContext.Provider value={{ show, success, error, warning, hide }}>
      {children}
      {toast ? (
        <View
          pointerEvents="box-none"
          style={[styles.host, { bottom: Math.max(insets.bottom, 12) + 82 }]}>
          <Pressable
            onPress={hide}
            accessibilityRole="alert"
            style={[
              styles.toast,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}>
            <Ionicons name={iconName} size={20} color={iconColor} />
            <Text style={[styles.text, { color: palette.text }]} numberOfLines={3}>
              {toast.message}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return ctx;
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    alignItems: 'center',
    zIndex: 300,
  },
  toast: {
    width: '100%',
    maxWidth: 460,
    minHeight: TouchTarget.minHeight,
    borderRadius: Radius.control,
    borderWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  text: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: FontFamily.semibold,
  },
});
