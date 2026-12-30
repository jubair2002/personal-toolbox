import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MoneyText } from '@/components/ui/money-text';
import { FontFamily, Radius, Spacing, TouchTarget } from '@/constants/design';
import type { AccountBalance, Category, Transaction } from '@/features/expenses/hooks';
import { usePalette } from '@/hooks/use-palette';
import { formatTxTime } from '@/lib/dates';

type TransactionRowProps = {
  tx: Transaction;
  accountsById: Map<string, AccountBalance>;
  categoriesById: Map<string, Category>;
  currency: string;
  hideAmount?: boolean;
  onPress: (tx: Transaction) => void;
};

export function TransactionRow({
  tx,
  accountsById,
  categoriesById,
  currency,
  hideAmount = false,
  onPress,
}: TransactionRowProps) {
  const palette = usePalette();
  const account = accountsById.get(tx.account_id);
  const toAccount = tx.to_account_id ? accountsById.get(tx.to_account_id) : undefined;
  const category = tx.category_id ? categoriesById.get(tx.category_id) : undefined;

  const isTransfer = tx.type === 'transfer';
  const isIncome = tx.type === 'income';

  const title = isTransfer
    ? `${account?.name ?? 'Account'} → ${toAccount?.name ?? 'Account'}`
    : category?.name ?? (isIncome ? 'Income' : 'Expense');

  const subtitle = isTransfer
    ? [tx.note || 'Transfer', formatTxTime(tx.happened_at)].join(' • ')
    : [account?.name ?? 'Account', tx.note, formatTxTime(tx.happened_at)]
        .filter(Boolean)
        .join(' • ');

  const iconName: keyof typeof Ionicons.glyphMap = isTransfer
    ? 'swap-horizontal-outline'
    : ((category?.icon as keyof typeof Ionicons.glyphMap) ??
      (isIncome ? 'arrow-down-outline' : 'arrow-up-outline'));

  const amountPrefix = isTransfer ? '' : isIncome ? '+' : '-';
  const amountColor = isTransfer
    ? palette.accent
    : isIncome
      ? palette.income
      : palette.expense;

  return (
    <Pressable
      onPress={() => onPress(tx)}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.68 : 1 }]}>
      <View style={[styles.iconCircle, { backgroundColor: palette.surfaceMuted }]}>
        <Ionicons
          name={iconName}
          size={19}
          color={isTransfer ? palette.accent : isIncome ? palette.income : palette.textSecondary}
        />
      </View>

      <View style={styles.mid}>
        <Text style={[styles.title, { color: palette.text }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.subtitle, { color: palette.textSecondary }]} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>

      <MoneyText
        amount={tx.amount}
        currency={currency}
        hidden={hideAmount}
        prefix={amountPrefix}
        style={[styles.amount, { color: amountColor }]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TouchTarget.minHeight + 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  iconCircle: {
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
    fontFamily: FontFamily.semibold,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: FontFamily.medium,
  },
  amount: {
    fontSize: 15,
    fontFamily: FontFamily.bold,
    flexShrink: 0,
  },
});
