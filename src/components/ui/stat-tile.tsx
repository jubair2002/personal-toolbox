import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { FontFamily, Radius, Spacing, TouchTarget } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';

type StatTileProps = {
  label: string;
  value: string;
  hint?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  tone?: 'default' | 'income' | 'expense' | 'warning' | 'accent';
  onPress?: () => void;
  style?: ViewStyle;
};

export function StatTile({
  label,
  value,
  hint,
  icon,
  tone = 'default',
  onPress,
  style,
}: StatTileProps) {
  const palette = usePalette();

  const valueColor =
    tone === 'income'
      ? palette.income
      : tone === 'expense'
        ? palette.expense
        : tone === 'warning'
          ? palette.warning
          : tone === 'accent'
            ? palette.accent
            : palette.text;

  const body = (
    <View
      style={[
        styles.tile,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
        },
        style,
      ]}>
      <View style={styles.topRow}>
        <Text numberOfLines={1} style={[styles.label, { color: palette.textSecondary }]}>
          {label}
        </Text>
        {icon ? <Ionicons name={icon} size={16} color={palette.textSecondary} /> : null}
      </View>
      <Text numberOfLines={1} style={[styles.value, { color: valueColor }]}>
        {value}
      </Text>
      {hint ? (
        <Text numberOfLines={1} style={[styles.hint, { color: palette.textSecondary }]}>
          {hint}
        </Text>
      ) : null}
    </View>
  );

  if (!onPress) return body;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.press, { opacity: pressed ? 0.72 : 1 }]}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  press: {
    flex: 1,
  },
  tile: {
    flex: 1,
    minHeight: TouchTarget.minHeight + 30,
    borderRadius: Radius.card,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.xs,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  label: {
    fontSize: 13,
    fontFamily: FontFamily.medium,
    flex: 1,
  },
  value: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: FontFamily.bold,
    fontVariant: ['tabular-nums'],
  },
  hint: {
    fontSize: 12,
    fontFamily: FontFamily.medium,
  },
});
