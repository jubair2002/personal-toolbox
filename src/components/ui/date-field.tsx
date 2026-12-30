import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FontFamily, Radius, Spacing, TouchTarget } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';

type DateFieldProps = {
  label: string;
  value: string;
  placeholder?: string;
  error?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  disabled?: boolean;
};

/**
 * Tap-to-pick date/time field (minHeight 48).
 * Wired to native @react-native-community/datetimepicker in Phase R5.
 */
export function DateField({
  label,
  value,
  placeholder = 'Select date',
  error,
  icon = 'calendar-outline',
  onPress,
  disabled = false,
}: DateFieldProps) {
  const palette = usePalette();

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || placeholder}`}
        style={({ pressed }) => [
          styles.field,
          {
            backgroundColor: disabled ? palette.surfaceMuted : palette.background,
            borderColor: error ? palette.expense : palette.border,
            opacity: disabled ? 0.55 : pressed ? 0.76 : 1,
          },
        ]}>
        <Ionicons name={icon} size={18} color={palette.textSecondary} />
        <Text
          numberOfLines={1}
          style={[
            styles.value,
            { color: value ? palette.text : palette.textSecondary },
          ]}>
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={16} color={palette.textSecondary} />
      </Pressable>
      {error ? (
        <Text style={[styles.error, { color: palette.expense }]}>{error}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontFamily: FontFamily.semibold,
  },
  field: {
    minHeight: TouchTarget.minHeight,
    borderWidth: 1,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.md + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  value: {
    flex: 1,
    fontSize: 15,
    fontFamily: FontFamily.medium,
  },
  error: {
    fontSize: 13,
    fontFamily: FontFamily.medium,
  },
});
