import { format, subMonths } from 'date-fns';
import { useMemo } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BarChart, PieChart } from 'react-native-gifted-charts';

import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { MoneyText } from '@/components/ui/money-text';
import { FontFamily, Spacing } from '@/constants/design';
import type { Category, Transaction } from '@/features/expenses/hooks';
import { usePalette } from '@/hooks/use-palette';
import { formatCompactMoney } from '@/lib/money';

type ChartsSectionProps = {
  monthDate: Date;
  monthTransactions: Transaction[];
  sixMonthTransactions: {
    id: string;
    type: string;
    amount: number;
    happened_at: string;
    category_id: string | null;
  }[];
  categoriesById: Map<string, Category>;
  currency: string;
  hideAmounts?: boolean;
};

function DonutCenterLabel({
  amount,
  currency,
  hidden,
  textColor,
  subColor,
}: {
  amount: number;
  currency: string;
  hidden: boolean;
  textColor: string;
  subColor: string;
}) {
  return (
    <View style={styles.centerLabel}>
      <Text style={[styles.centerCaption, { color: subColor }]}>Spent</Text>
      <Text style={[styles.centerAmount, { color: textColor }]}>
        {hidden ? '••••' : formatCompactMoney(amount, currency)}
      </Text>
    </View>
  );
}

export function ChartsSection({
  monthDate,
  monthTransactions,
  sixMonthTransactions,
  categoriesById,
  currency,
  hideAmounts = false,
}: ChartsSectionProps) {
  const palette = usePalette();
  const { width } = useWindowDimensions();
  const cardInnerWidth = Math.min(width - 32, 608) - 32;

  const { pieData, totalExpense } = useMemo(() => {
    const totals = new Map<string, { label: string; value: number; color: string }>();
    let grandTotal = 0;

    for (const tx of monthTransactions) {
      if (tx.type !== 'expense') continue;
      const amt = Number(tx.amount);
      if (!Number.isFinite(amt) || amt <= 0) continue;
      grandTotal += amt;
      const key = tx.category_id ?? '__uncategorized__';
      const cat = tx.category_id ? categoriesById.get(tx.category_id) : undefined;
      const prev = totals.get(key);
      totals.set(key, {
        label: cat?.name ?? 'Uncategorized',
        value: (prev?.value ?? 0) + amt,
        color: cat?.color ?? palette.textSecondary,
      });
    }

    const sorted = Array.from(totals.values()).sort((a, b) => b.value - a.value);
    return { pieData: sorted, totalExpense: grandTotal };
  }, [monthTransactions, categoriesById, palette.textSecondary]);

  const monthlyBuckets = useMemo(() => {
    const buckets: {
      key: string;
      label: string;
      fullLabel: string;
      income: number;
      expense: number;
    }[] = [];

    for (let i = 2; i >= 0; i -= 1) {
      const d = subMonths(monthDate, i);
      buckets.push({
        key: format(d, 'yyyy-MM'),
        label: format(d, 'MMM'),
        fullLabel: format(d, 'MMM yyyy'),
        income: 0,
        expense: 0,
      });
    }

    const map = new Map(buckets.map((b) => [b.key, b]));
    for (const tx of sixMonthTransactions) {
      const key = format(new Date(tx.happened_at), 'yyyy-MM');
      const bucket = map.get(key);
      if (!bucket) continue;
      const parsedAmt = Number(tx.amount);
      if (!Number.isFinite(parsedAmt)) continue;
      if (tx.type === 'income') bucket.income += parsedAmt;
      if (tx.type === 'expense') bucket.expense += parsedAmt;
    }
    return buckets;
  }, [monthDate, sixMonthTransactions]);

  const barData = useMemo(
    () =>
      monthlyBuckets.flatMap((bucket) => [
        {
          value: bucket.income,
          label: bucket.label,
          spacing: 6,
          labelWidth: 58,
          labelTextStyle: { color: palette.textSecondary, fontSize: 12 },
          frontColor: palette.income,
        },
        {
          value: bucket.expense,
          frontColor: palette.expense,
        },
      ]),
    [monthlyBuckets, palette.expense, palette.income, palette.textSecondary]
  );

  const hasSixMonthData = barData.some((item) => item.value > 0);
  const maxBarValue = Math.max(100, ...barData.map((b) => b.value));

  return (
    <View style={styles.container}>
      <Card>
        <Text style={[styles.cardTitle, { color: palette.text }]}>Spending by category</Text>
        {pieData.length === 0 ? (
          <EmptyState
            icon="pie-chart-outline"
            title="No expenses this month"
            subtitle="Record expenses to see your category breakdown here."
          />
        ) : (
          <View style={styles.pieWrap}>
            <PieChart
              data={pieData.map((slice) => ({ value: slice.value, color: slice.color }))}
              donut
              radius={84}
              innerRadius={56}
              innerCircleColor={palette.surface}
              centerLabelComponent={() => (
                <DonutCenterLabel
                  amount={totalExpense}
                  currency={currency}
                  hidden={hideAmounts}
                  textColor={palette.text}
                  subColor={palette.textSecondary}
                />
              )}
            />

            <View style={styles.legend}>
              {pieData.map((item, idx) => {
                const pct = totalExpense > 0 ? Math.round((item.value / totalExpense) * 100) : 0;
                return (
                  <View
                    key={item.label}
                    style={[
                      styles.legendRow,
                      idx > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: palette.border,
                      },
                    ]}>
                    <View style={[styles.dot, { backgroundColor: item.color }]} />
                    <Text style={[styles.legendLabel, { color: palette.text }]} numberOfLines={1}>
                      {item.label}
                    </Text>
                    <Text style={[styles.legendPct, { color: palette.textSecondary }]}>{pct}%</Text>
                    <MoneyText
                      amount={item.value}
                      currency={currency}
                      hidden={hideAmounts}
                      style={[styles.legendValue, { color: palette.text }]}
                    />
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </Card>

      <Card>
        <View style={styles.barHeader}>
          <Text style={[styles.cardTitle, { color: palette.text }]}>3-month cashflow</Text>
          <View style={styles.barLegend}>
            <View style={styles.barLegendItem}>
              <View style={[styles.smallDot, { backgroundColor: palette.income }]} />
              <Text style={[styles.barLegendText, { color: palette.textSecondary }]}>In</Text>
            </View>
            <View style={styles.barLegendItem}>
              <View style={[styles.smallDot, { backgroundColor: palette.expense }]} />
              <Text style={[styles.barLegendText, { color: palette.textSecondary }]}>Out</Text>
            </View>
          </View>
        </View>

        {!hasSixMonthData ? (
          <EmptyState
            icon="bar-chart-outline"
            title="Not enough history yet"
            subtitle="Your monthly income vs expense comparison will appear here."
          />
        ) : (
          <>
            <View style={styles.chartBox}>
              <BarChart
                data={barData}
                width={Math.max(220, cardInnerWidth - 48)}
                height={180}
                barWidth={26}
                spacing={36}
                roundedTop
                hideRules={false}
                rulesColor={palette.border}
                xAxisColor={palette.border}
                yAxisColor="transparent"
                noOfSections={4}
                maxValue={Math.ceil(maxBarValue * 1.15)}
                yAxisTextStyle={{ color: palette.textSecondary, fontSize: 10 }}
                yAxisLabelWidth={48}
                formatYLabel={(val) =>
                  hideAmounts ? '•' : formatCompactMoney(Number(val), currency)
                }
              />
            </View>

            <View style={[styles.totalsTable, { borderTopColor: palette.border }]}>
              <View style={styles.totalsHeader}>
                <Text style={[styles.totalColMonth, { color: palette.textSecondary }]}>Month</Text>
                <Text style={[styles.totalColNum, { color: palette.textSecondary }]}>In</Text>
                <Text style={[styles.totalColNum, { color: palette.textSecondary }]}>Out</Text>
                <Text style={[styles.totalColNum, { color: palette.textSecondary }]}>Net</Text>
              </View>
              {[...monthlyBuckets].reverse().map((b) => {
                const net = b.income - b.expense;
                return (
                  <View
                    key={b.key}
                    style={[
                      styles.totalsRow,
                      { borderTopColor: palette.border },
                    ]}>
                    <Text style={[styles.totalMonthText, { color: palette.text }]}>
                      {b.fullLabel}
                    </Text>
                    <MoneyText
                      amount={b.income}
                      currency={currency}
                      hidden={hideAmounts}
                      style={[styles.totalNumText, { color: palette.income }]}
                    />
                    <MoneyText
                      amount={b.expense}
                      currency={currency}
                      hidden={hideAmounts}
                      style={[styles.totalNumText, { color: palette.expense }]}
                    />
                    <MoneyText
                      amount={net}
                      currency={currency}
                      hidden={hideAmounts}
                      prefix={net > 0 ? '+' : ''}
                      style={[
                        styles.totalNumText,
                        { color: net >= 0 ? palette.text : palette.expense },
                      ]}
                    />
                  </View>
                );
              })}
            </View>
          </>
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.lg,
  },
  cardTitle: {
    fontSize: 17,
    fontFamily: FontFamily.bold,
  },
  pieWrap: {
    alignItems: 'center',
    gap: Spacing.lg,
    paddingTop: Spacing.xs,
  },
  centerLabel: {
    alignItems: 'center',
  },
  centerCaption: {
    fontSize: 12,
    fontFamily: FontFamily.semibold,
  },
  centerAmount: {
    fontSize: 16,
    fontFamily: FontFamily.bold,
    fontVariant: ['tabular-nums'],
  },
  legend: {
    width: '100%',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm + 2,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendLabel: {
    flex: 1,
    fontSize: 14,
    fontFamily: FontFamily.semibold,
  },
  legendPct: {
    fontSize: 13,
    fontFamily: FontFamily.medium,
    width: 40,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  legendValue: {
    fontSize: 14,
    fontFamily: FontFamily.bold,
    minWidth: 88,
    textAlign: 'right',
  },
  barHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  barLegend: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  barLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  smallDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  barLegendText: {
    fontSize: 13,
    fontFamily: FontFamily.semibold,
  },
  chartBox: {
    paddingTop: Spacing.sm,
    overflow: 'hidden',
  },
  totalsTable: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.md,
    gap: 0,
  },
  totalsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: Spacing.sm,
  },
  totalColMonth: {
    flex: 1.1,
    fontSize: 12,
    fontFamily: FontFamily.semibold,
  },
  totalColNum: {
    flex: 1,
    fontSize: 12,
    fontFamily: FontFamily.semibold,
    textAlign: 'right',
  },
  totalsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.sm + 1,
  },
  totalMonthText: {
    flex: 1.1,
    fontSize: 13,
    fontFamily: FontFamily.semibold,
  },
  totalNumText: {
    flex: 1,
    fontSize: 12,
    fontFamily: FontFamily.semibold,
    textAlign: 'right',
  },
});
