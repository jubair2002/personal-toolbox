import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { MoneyText } from '@/components/ui/money-text';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonListCard } from '@/components/ui/skeleton';
import { StatTile } from '@/components/ui/stat-tile';
import { FontFamily, Spacing } from '@/constants/design';
import { useAccounts } from '@/features/expenses/hooks';
import { useLoans } from '@/features/loans/hooks';
import { LoanModal, LoanPaymentModal } from '@/features/loans/loan-modal';
import { useProfile } from '@/features/profile/use-profile';
import { usePalette } from '@/hooks/use-palette';
import { formatShortDate } from '@/lib/dates';
import { usePreferences } from '@/lib/preferences';
import { supabase } from '@/lib/supabase';

export default function LoanDetailScreen() {
  const palette = usePalette();
  const { hideBalances } = usePreferences();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: profile } = useProfile();
  const currency = profile?.currency || 'BDT';

  const { data: loans = [], isLoading, refetch, isRefetching } = useLoans();
  const { data: accounts = [] } = useAccounts();
  const [editOpen, setEditOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);

  const loan = loans.find((l) => l.id === id) ?? null;

  const paymentsQuery = useQuery({
    queryKey: ['loan-payments', id],
    enabled: Boolean(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('loan_payments')
        .select('*')
        .eq('loan_id', id!)
        .order('paid_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const payments = paymentsQuery.data ?? [];
  const accountsById = new Map(accounts.map((a) => [a.id, a]));
  const isLent = loan?.direction === 'lent';
  const settled = (loan?.remaining_amount ?? 0) <= 0;

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching || paymentsQuery.isRefetching}
            onRefresh={() => {
              refetch();
              paymentsQuery.refetch();
            }}
            tintColor={palette.accent}
          />
        }>
        <PageHeader
          title={loan?.person ?? 'Loan'}
          subtitle={loan ? (isLent ? 'Money lent' : 'Money borrowed') : undefined}
          onBack={() => router.back()}
          right={
            loan ? (
              <AppButton
                title="Edit"
                variant="secondary"
                onPress={() => setEditOpen(true)}
                style={styles.editBtn}
              />
            ) : null
          }
        />

        <View style={styles.body}>
          {isLoading ? (
            <SkeletonListCard rows={3} />
          ) : !loan ? (
            <Card>
              <EmptyState
                icon="people-outline"
                title="Loan not found"
                subtitle="It may have been deleted."
                actionTitle="Back to loan book"
                onAction={() => router.back()}
              />
            </Card>
          ) : (
            <>
              <View style={styles.tileRow}>
                <StatTile
                  label="Remaining"
                  value={hideBalances ? '••••' : `${loan.remaining_amount.toFixed(0)} ${currency}`}
                  tone={settled ? 'default' : isLent ? 'income' : 'expense'}
                  hint={settled ? 'Settled' : loan.due_date ? `Due ${loan.due_date}` : undefined}
                />
                <StatTile
                  label="Paid so far"
                  value={hideBalances ? '••••' : `${loan.paid_total.toFixed(0)} ${currency}`}
                  hint={`of ${loan.amount.toFixed(0)} ${currency}`}
                />
              </View>

              {!settled ? (
                <AppButton
                  title="Record payment"
                  onPress={() => setPayOpen(true)}
                />
              ) : null}

              {loan.note ? (
                <Card>
                  <Text style={[styles.sectionTitle, { color: palette.text }]}>Note</Text>
                  <Text style={[styles.noteText, { color: palette.textSecondary }]}>
                    {loan.note}
                  </Text>
                </Card>
              ) : null}

              <Card style={styles.listCard}>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  Payment history
                </Text>
                {paymentsQuery.isLoading ? (
                  <SkeletonListCard rows={2} />
                ) : payments.length === 0 ? (
                  <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
                    No payments recorded yet.
                  </Text>
                ) : (
                  payments.map((p, idx) => {
                    const acc = p.account_id ? accountsById.get(p.account_id) : undefined;
                    return (
                      <View
                        key={p.id}
                        style={[
                          styles.payRow,
                          idx > 0 && {
                            borderTopWidth: StyleSheet.hairlineWidth,
                            borderTopColor: palette.border,
                          },
                        ]}>
                        <View style={styles.payMid}>
                          <Text style={[styles.payDate, { color: palette.text }]}>
                            {formatShortDate(p.paid_at)}
                          </Text>
                          <Text style={[styles.paySub, { color: palette.textSecondary }]}>
                            {acc ? acc.name : 'No account linked'}
                          </Text>
                        </View>
                        <MoneyText
                          amount={p.amount}
                          currency={currency}
                          hidden={hideBalances}
                          style={[styles.payAmount, { color: palette.income }]}
                        />
                      </View>
                    );
                  })
                )}
              </Card>
            </>
          )}
        </View>
      </ScrollView>

      <LoanModal
        visible={editOpen}
        editing={loan}
        currency={currency}
        onClose={() => setEditOpen(false)}
      />
      <LoanPaymentModal
        visible={payOpen}
        loan={loan}
        accounts={accounts}
        currency={currency}
        onClose={() => {
          setPayOpen(false);
          paymentsQuery.refetch();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingBottom: 32 },
  editBtn: { minHeight: 40, paddingHorizontal: 14 },
  body: {
    paddingHorizontal: Spacing.screenPadding,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  tileRow: { flexDirection: 'row', gap: Spacing.md },
  listCard: { paddingVertical: Spacing.sm, gap: 0 },
  sectionTitle: { fontSize: 17, fontFamily: FontFamily.bold, paddingVertical: Spacing.sm },
  noteText: { fontSize: 15, lineHeight: 21, fontFamily: FontFamily.medium },
  emptyText: { fontSize: 14, fontFamily: FontFamily.medium, paddingVertical: Spacing.sm },
  payRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  payMid: { flex: 1, gap: 2 },
  payDate: { fontSize: 14, fontFamily: FontFamily.semibold },
  paySub: { fontSize: 12, fontFamily: FontFamily.medium },
  payAmount: { fontSize: 15, fontFamily: FontFamily.bold },
});
