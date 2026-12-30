import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { FontFamily, Radius, Spacing, TouchTarget } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';

type ListRowProps = {
  title: string;
  subtitle?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  iconBg?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  trailingText?: string;
  trailingTone?: 'default' | 'income' | 'expense' | 'warning' | 'accent';
  showChevron?: boolean;
  showDivider?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  style?: ViewStyle;
};

export function ListRow({
  title,
  subtitle,
  icon,
  iconColor,
  iconBg,
  leading,
  trailing,
  trailingText,
  trailingTone = 'default',
  showChevron = false,
  showDivider = false,
  destructive = false,
  disabled = false,
  onPress,
  style,
}: ListRowProps) {
  const palette = usePalette();

  const resolvedIconColor =
    iconColor ?? (destructive ? palette.expense : palette.textSecondary);
  const resolvedIconBg =
    iconBg ?? (destructive ? palette.expenseSoft : palette.surfaceMuted);

  const trailingColor =
    trailingTone === 'income'
      ? palette.income
      : trailingTone === 'expense'
        ? palette.expense
        : trailingTone === 'warning'
          ? palette.warning
          : trailingTone === 'accent'
            ? palette.accent
            : palette.text;

  const content = (
    <View
      style={[
        styles.row,
        showDivider && {
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: palette.border,
        },
        style,
      ]}>
      {leading ? (
        leading
      ) : icon ? (
        <View style={[styles.iconBox, { backgroundColor: resolvedIconBg }]}>
          <Ionicons name={icon} size={19} color={resolvedIconColor} />
        </View>
      ) : null}

      <View style={styles.mid}>
        <Text
          numberOfLines={1}
          style={[
            styles.title,
            { color: destructive ? palette.expense : palette.text },
          ]}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            numberOfLines={2}
            style={[styles.subtitle, { color: palette.textSecondary }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {trailing ? (
        trailing
      ) : trailingText ? (
        <Text
          numberOfLines={1}
          style={[styles.trailingText, { color: trailingColor }]}>
          {trailingText}
        </Text>
      ) : null}

      {showChevron ? (
        <Ionicons
          name="chevron-forward"
          size={18}
          color={destructive ? palette.expense : palette.textSecondary}
        />
      ) : null}
    </View>
  );

  if (!onPress) {
    return content;
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => ({
        opacity: disabled ? 0.5 : pressed ? 0.68 : 1,
      })}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TouchTarget.minHeight + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  mid: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: FontFamily.semibold,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: FontFamily.medium,
  },
  trailingText: {
    fontSize: 15,
    fontFamily: FontFamily.bold,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
});
