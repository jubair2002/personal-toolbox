import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FontFamily, Radius } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';

export type FilterChipOption<T extends string> = {
  value: T;
  label: string;
  count?: number;
};

type FilterChipsProps<T extends string> = {
  options: FilterChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  scrollable?: boolean;
};

export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  scrollable = false,
}: FilterChipsProps<T>) {
  const palette = usePalette();

  const chips = options.map((opt) => {
    const active = opt.value === value;
    const label =
      typeof opt.count === 'number' ? `${opt.label} (${opt.count})` : opt.label;
    return (
      <Pressable
        key={opt.value}
        onPress={() => onChange(opt.value)}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        hitSlop={4}
        style={({ pressed }) => [
          styles.chip,
          {
            backgroundColor: active ? palette.accent : palette.surface,
            borderColor: active ? palette.accent : palette.border,
            opacity: pressed ? 0.78 : 1,
          },
        ]}>
        <Text
          numberOfLines={1}
          style={[
            styles.label,
            {
              color: active ? palette.onAccent : palette.textSecondary,
              fontFamily: active ? FontFamily.bold : FontFamily.semibold,
            },
          ]}>
          {label}
        </Text>
      </Pressable>
    );
  });

  if (scrollable) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}>
        {chips}
      </ScrollView>
    );
  }

  return <View style={styles.wrapRow}>{chips}</View>;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 2,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: 13,
    borderRadius: Radius.chip,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 13,
  },
});
