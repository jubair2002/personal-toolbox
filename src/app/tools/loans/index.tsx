import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterChips } from '@/components/ui/filter-chips';
import { MoneyText } from '@/components/ui/money-text';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonListCard } from '@/components/ui/skeleton';
import { StatTile } from '@/components/ui/stat-tile';
import { useToast } from '@/components/ui/toast';
import { FontFamily, Radius, Spacing, TouchTarget } from '@/constants/design';
import { useLoans } from '@/features/loans/hooks';
import { LoanModal } from '@/features/loans/loan-modal';
import { useProfile } from '@/features/profile/use-profile';
import { usePalette } from '@/hooks/use-palette';
import { exportRowsAsCsv } from '@/lib/csv-export';
import { usePreferences } from '@/lib/preferences';

type LoanFilter = 'all' | 'lent' | 'borrowed';

export default function LoansToolScreen() {
  const palette = usePalette();
  const toast = useToast();
  const { hideBalances } = usePreferences();
  const { data: profile } = useProfile();
  const currency = profile?.currency || 'BDT';

  const { data: loans = [], isLoading, error, refetch, isRefetching } = useLoans();
  const [filter, setFilter] = useState<LoanFilter>('all');
  const [modalVisible, setModalVisible] = useState(false);

  async function handleExportLoans() {
    if (loans.length === 0) {
      toast.warning('No loans to export.');
      return;
    }
    try {
      await exportRowsAsCsv(
        'loans',
        ['Person', 'Direction', 'Amount', 'Paid', 'Remaining', 'Loan Date', 'Due Date', 'Note'],
        loans.map((l) => [
          l.person,
          l.direction,
          l.amount,
          l.paid_total,
          l.remaining_amount,
          l.loan_date,
          l.due_date ?? '',
          l.note,
        ])
      );
      toast.success('Exported loans CSV.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed.');
    }
  }

  const totalLent = loans
    .filter((l) => l.direction === 'lent')
    .reduce((s, l) => s + l.remaining_amount, 0);
  const totalBorrowed = loans
    .filter((l) => l.direction === 'borrowed')
    .reduce((s, l) => s + l.remaining_amount, 0);

  const visibleLoans = loans.filter((l) => filter === 'all' || l.direction === filter);

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              refetch();
            }}
            tintColor={palette.accent}
          />
        }>
        <PageHeader
          title="Loan Book"
          subtitle={`${loans.filter((l) => l.remaining_amount > 0).length} open`}
          onBack={() => router.back()}
          right={
            <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
              <Pressable
                onPress={handleExportLoans}
                hitSlop={6}
                accessibilityLabel="Export loans CSV"
                style={[
                  styles.iconBtn,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}>
                <Ionicons name="download-outline" size={18} color={palette.textSecondary} />
              </Pressable>
              <Pressable
                onPress={() => setModalVisible(true)}
                style={[styles.addBtn, { backgroundColor: palette.accent }]}>
                <Ionicons name="add" size={18} color={palette.onAccent} />
                <Text style={[styles.addBtnText, { color: palette.onAccent }]}>Loan</Text>
              </Pressable>
            </View>
          }
        />

        <View style={styles.body}>
          <View style={styles.tileRow}>
            <StatTile
              label="You lent"
              value={hideBalances ? '••••' : `${totalLent.toFixed(0)} ${currency}`}
              tone="income"
            />
            <StatTile
              label="You borrowed"
              value={hideBalances ? '••••' : `${totalBorrowed.toFixed(0)} ${currency}`}
              tone="expense"
            />
          </View>

          <FilterChips<LoanFilter>
            options={[
              { value: 'all', label: 'All', count: loans.length },
              { value: 'lent', label: 'Lent' },
              { value: 'borrowed', label: 'Borrowed' },
            ]}
            value={filter}
            onChange={setFilter}
          />

          {isLoading ? (
            <SkeletonListCard rows={3} />
          ) : error ? (
            <Card>
              <EmptyState
                icon="alert-circle-outline"
                title="Could not load loans"
                subtitle={error instanceof Error ? error.message : 'Please try again.'}
                actionTitle="Retry"
                onAction={() => refetch()}
              />
            </Card>
          ) : visibleLoans.length === 0 ? (
            <Card>
              <EmptyState
                icon="people-outline"
                title="No loans recorded"
                subtitle="Track money you lent or borrowed and log repayments."
                actionTitle="Add loan"
                onAction={() => setModalVisible(true)}
              />
            </Card>
          ) : (
            <Card style={styles.listCard}>
              {visibleLoans.map((loan, idx) => {
                const isLent = loan.direction === 'lent';
                const settled = loan.remaining_amount <= 0;
                return (
                  <Pressable
                    key={loan.id}
                    onPress={() => router.push(`/tools/loans/${loan.id}`)}
                    style={({ pressed }) => [
                      styles.itemRow,
                      idx > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: palette.border,
                      },
                      { opacity: pressed ? 0.72 : 1 },
                    ]}>
                    <View style={[styles.iconBox, { backgroundColor: palette.surfaceMuted }]}>
                      <Ionicons
                        name={isLent ? 'arrow-up-outline' : 'arrow-down-outline'}
                        size={19}
                        color={settled ? palette.textSecondary : isLent ? palette.income : palette.expense}
                      />
                    </View>
                    <View style={styles.rowText}>
                      <Text style={[styles.rowTitle, { color: palette.text }]} numberOfLines={1}>
                        {loan.person}
                      </Text>
                      <Text style={[styles.rowMeta, { color: palette.textSecondary }]}>
                        {isLent ? 'Lent' : 'Borrowed'}
                        {settled ? ' • Settled' : loan.due_date ? ` • Due ${loan.due_date}` : ''}
                      </Text>
                    </View>
                    <MoneyText
                      amount={loan.remaining_amount}
                      currency={currency}
                      hidden={hideBalances}
                      style={[
                        styles.amount,
                        {
                          color: settled
                            ? palette.textSecondary
                            : isLent
                              ? palette.income
                              : palette.expense,
                        },
                      ]}
                    />
                    <Ionicons name="chevron-forward" size={16} color={palette.textSecondary} />
                  </Pressable>
                );
              })}
            </Card>
          )}
        </View>
      </ScrollView>

      <LoanModal
        visible={modalVisible}
        editing={null}
        currency={currency}
        onClose={() => setModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingBottom: 32 },
  iconBtn: {
    width: TouchTarget.minHeight - 6,
    height: TouchTarget.minHeight - 6,
    borderRadius: Radius.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    minHeight: TouchTarget.minHeight - 6,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.md + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addBtnText: { fontSize: 13, fontFamily: FontFamily.bold },
  body: {
    paddingHorizontal: Spacing.screenPadding,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  tileRow: { flexDirection: 'row', gap: Spacing.md },
  listCard: { paddingVertical: Spacing.xs, gap: 0 },
  itemRow: {
    minHeight: TouchTarget.minHeight + 12,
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
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 15, fontFamily: FontFamily.semibold },
  rowMeta: { fontSize: 13, fontFamily: FontFamily.medium },
  amount: { fontSize: 15, fontFamily: FontFamily.bold },
});
