import { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { FontFamily, Radius, Spacing } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const palette = usePalette();

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!loading) onCancel();
      return true;
    });
    return () => sub.remove();
  }, [visible, loading, onCancel]);

  if (!visible) return null;

  return (
    <View style={styles.overlay}>
      <Pressable
        style={styles.backdrop}
        onPress={loading ? undefined : onCancel}
        accessibilityLabel="Dismiss dialog"
      />
      <View
        accessibilityRole="alert"
        style={[
          styles.dialog,
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
          },
        ]}>
        <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
        <Text style={[styles.message, { color: palette.textSecondary }]}>{message}</Text>
        <View style={styles.actions}>
          <AppButton
            title={cancelLabel}
            variant="secondary"
            onPress={onCancel}
            disabled={loading}
            style={styles.actionBtn}
          />
          <AppButton
            title={confirmLabel}
            variant={destructive ? 'danger' : 'primary'}
            onPress={onConfirm}
            loading={loading}
            style={styles.actionBtn}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 250,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(16, 16, 23, 0.56)',
  },
  dialog: {
    width: '100%',
    maxWidth: 400,
    borderRadius: Radius.card,
    borderWidth: 1,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
    fontFamily: FontFamily.bold,
  },
  message: {
    fontSize: 15,
    lineHeight: 21,
    fontFamily: FontFamily.medium,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.xs,
  },
  actionBtn: {
    flex: 1,
  },
});
