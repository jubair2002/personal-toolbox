import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FontFamily, Radius, Spacing, TouchTarget } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';

type PageHeaderProps = {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onBack?: () => void;
};

export function PageHeader({ title, subtitle, right, onBack }: PageHeaderProps) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + Spacing.md }]}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [
            styles.backBtn,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              opacity: pressed ? 0.72 : 1,
            },
          ]}>
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </Pressable>
      ) : null}
      <View style={styles.left}>
        <Text numberOfLines={1} style={[styles.title, { color: palette.text }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} style={[styles.subtitle, { color: palette.textSecondary }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingHorizontal: Spacing.screenPadding,
    paddingBottom: Spacing.md,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  backBtn: {
    width: TouchTarget.minHeight - 6,
    height: TouchTarget.minHeight - 6,
    borderRadius: Radius.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  left: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: FontFamily.bold,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: FontFamily.medium,
  },
  right: {
    flexShrink: 0,
  },
});
