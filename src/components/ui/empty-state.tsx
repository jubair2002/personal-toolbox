import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { FontFamily, Radius, Spacing } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';

type EmptyStateProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  actionTitle?: string;
  onAction?: () => void;
  actionLoading?: boolean;
};

export function EmptyState({
  icon,
  title,
  subtitle,
  actionTitle,
  onAction,
  actionLoading,
}: EmptyStateProps) {
  const palette = usePalette();

  return (
    <View style={styles.container}>
      <View style={[styles.circle, { backgroundColor: palette.surfaceMuted }]}>
        <Ionicons name={icon} size={26} color={palette.textSecondary} />
      </View>
      <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
      <Text style={[styles.subtitle, { color: palette.textSecondary }]}>{subtitle}</Text>
      {actionTitle && onAction ? (
        <AppButton
          title={actionTitle}
          onPress={onAction}
          loading={actionLoading}
          style={styles.button}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  circle: {
    width: 52,
    height: 52,
    borderRadius: Radius.card,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  title: {
    fontSize: 17,
    fontFamily: FontFamily.bold,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: FontFamily.medium,
    textAlign: 'center',
    maxWidth: 280,
  },
  button: {
    marginTop: Spacing.sm,
    minWidth: 190,
  },
});
