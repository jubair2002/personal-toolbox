import { Text, type StyleProp, type TextStyle } from 'react-native';

import { FontFamily } from '@/constants/design';
import { formatMoney } from '@/lib/money';

type MoneyTextProps = {
  amount: number | string | null | undefined;
  currency?: string;
  hidden?: boolean;
  prefix?: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
};

/**
 * Renders formatted money with tabular numerals in Manrope while falling back
 * to the system font for the Bengali Taka sign (৳), which Manrope lacks.
 */
export function MoneyText({
  amount,
  currency = 'BDT',
  hidden = false,
  prefix = '',
  style,
  numberOfLines = 1,
}: MoneyTextProps) {
  if (hidden) {
    return (
      <Text style={[style, { fontVariant: ['tabular-nums'] }]} numberOfLines={numberOfLines}>
        ••••
      </Text>
    );
  }

  const formatted = `${prefix}${formatMoney(amount, currency)}`;
  const takaIndex = formatted.indexOf('৳');

  if (takaIndex === -1) {
    return (
      <Text style={[style, { fontVariant: ['tabular-nums'] }]} numberOfLines={numberOfLines}>
        {formatted}
      </Text>
    );
  }

  const before = formatted.slice(0, takaIndex);
  const after = formatted.slice(takaIndex + 1);

  return (
    <Text style={[style, { fontVariant: ['tabular-nums'] }]} numberOfLines={numberOfLines}>
      {before}
      <Text style={{ fontFamily: FontFamily.system }}>৳</Text>
      {after}
    </Text>
  );
}
