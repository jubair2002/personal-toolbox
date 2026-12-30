import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { FontFamily, Radius, TouchTarget } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';
import { currencySymbol, sanitizeAmountInput } from '@/lib/money';
import { usePreferences } from '@/lib/preferences';

type AmountInputProps = {
  label?: string;
  value: string;
  onChangeValue: (next: string) => void;
  currency?: string;
  error?: string;
  placeholder?: string;
  size?: 'default' | 'hero';
  accentColor?: string;
  editable?: boolean;
};

/**
 * Shared amount input:
 * - keeps raw string while typing (never live-formats into the input)
 * - accepts digits and at most one decimal point (12 whole digits, 2 decimals)
 * - sanitizes pasted values like "1,200" -> "1200"
 * - avoids fontVariant: ['tabular-nums'] on TextInput (Android Fabric safety)
 */
export function AmountInput({
  label,
  value,
  onChangeValue,
  currency = 'BDT',
  error,
  placeholder = '0.00',
  size = 'default',
  accentColor,
  editable = true,
}: AmountInputProps) {
  const palette = usePalette();
  const { resolvedScheme: scheme } = usePreferences();
  const [focused, setFocused] = useState(false);

  const isHero = size === 'hero';
  const symbol = currencySymbol(currency);
  const placeholderColor =
    scheme === 'dark' ? 'rgba(139, 151, 173, 0.45)' : 'rgba(100, 116, 139, 0.55)';
  const valueColor = accentColor ?? (editable ? palette.text : palette.textSecondary);

  function handleChangeText(next: string) {
    onChangeValue(sanitizeAmountInput(next));
  }

  return (
    <View style={styles.container}>
      {label ? (
        <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      ) : null}

      <View
        style={[
          isHero ? styles.heroWrap : styles.defaultWrap,
          {
            backgroundColor: editable
              ? isHero
                ? palette.surfaceMuted
                : palette.background
              : palette.surfaceMuted,
            borderColor: error
              ? palette.danger
              : focused
                ? palette.accent
                : palette.border,
          },
        ]}>
        <Text
          style={[
            isHero ? styles.heroSymbol : styles.defaultSymbol,
            { color: isHero ? valueColor : palette.textSecondary },
          ]}>
          {symbol}
        </Text>

        <TextInput
          value={value}
          onChangeText={handleChangeText}
          placeholder={placeholder}
          placeholderTextColor={placeholderColor}
          keyboardType="decimal-pad"
          editable={editable}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoCorrect={false}
          autoCapitalize="none"
          style={[
            isHero ? styles.heroInput : styles.defaultInput,
            { color: valueColor },
          ]}
        />
      </View>

      {error ? <Text style={[styles.error, { color: palette.danger }]}>{error}</Text> : null}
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
  defaultWrap: {
    minHeight: TouchTarget.minHeight,
    borderWidth: 1,
    borderRadius: Radius.control,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  defaultSymbol: {
    fontSize: 16,
    fontFamily: FontFamily.system,
    fontWeight: '700',
  },
  defaultInput: {
    flex: 1,
    fontSize: 16,
    fontFamily: FontFamily.semibold,
    minHeight: TouchTarget.minHeight - 2,
    paddingVertical: 0,
  },
  heroWrap: {
    minHeight: 72,
    borderWidth: 1,
    borderRadius: Radius.card,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  heroSymbol: {
    fontSize: 28,
    fontFamily: FontFamily.system,
    fontWeight: '700',
  },
  heroInput: {
    flexGrow: 0,
    flexShrink: 1,
    minWidth: 110,
    fontSize: 34,
    fontFamily: FontFamily.bold,
    paddingVertical: 8,
    textAlign: 'left',
  },
  error: {
    fontSize: 13,
    fontFamily: FontFamily.medium,
  },
});
