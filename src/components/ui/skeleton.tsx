import { StyleSheet, View, type DimensionValue, type ViewStyle } from 'react-native';

import { Radius, Spacing } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';

type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
};

/**
 * Calm flat placeholder block for loading states (no busy animations).
 */
export function Skeleton({
  width = '100%',
  height = 16,
  borderRadius = 8,
  style,
}: SkeletonProps) {
  const palette = usePalette();

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: palette.surfaceMuted,
        },
        style,
      ]}
    />
  );
}

export function SkeletonListCard({ rows = 4 }: { rows?: number }) {
  const palette = usePalette();

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.surface, borderColor: palette.border },
      ]}>
      {Array.from({ length: rows }).map((_, index) => (
        <View
          key={index}
          style={[
            styles.row,
            index > 0 && {
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: palette.border,
            },
          ]}>
          <Skeleton width={40} height={40} borderRadius={Radius.control} />
          <View style={styles.mid}>
            <Skeleton width="58%" height={14} />
            <Skeleton width="38%" height={12} />
          </View>
          <Skeleton width={68} height={15} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.card,
    borderWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  mid: {
    flex: 1,
    gap: Spacing.sm,
  },
});
