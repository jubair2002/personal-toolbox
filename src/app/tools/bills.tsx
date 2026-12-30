import Ionicons from '@expo/vector-icons/Ionicons';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { MoneyText } from '@/components/ui/money-text';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonListCard } from '@/components/ui/skeleton';
import { FontFamily, Radius, Spacing, TouchTarget } from '@/constants/design';
import { BillModal } from '@/features/bills/bill-modal';
import { useBills, type Bill } from '@/features/bills/hooks';
import { PayBillModal } from '@/features/bills/pay-bill-modal';
import { useAccounts, useCategories } from '@/features/expenses/hooks';
import { useProfile } from '@/features/profile/use-profile';
import { usePalette } from '@/hooks/use-palette';
import { usePreferences } from '@/lib/preferences';

export default function BillsToolScreen() {
  const palette = usePalette();
  const { hideBalances } = usePreferences();
  const { data: profile } = useProfile();
  const currency = profile?.currency || 'BDT';

  const { data: allBills = [], isLoading, error, refetch, isRefetching } = useBills();
  const bills = allBills.filter((b) => b.kind === 'bill');
  const { data: accounts = [] } = useAccounts();
  const { data: categories = [] } = useCategories();

  const [billModalVisible, setBillModalVisible] = useState(false);
  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [payingBill, setPayingBill] = useState<Bill | null>(null);

  function openPayBill(bill: Bill) {
    if (accounts.length === 0) {
      Alert.alert(
        'No account yet',
        'Add an account in Money first so paying this bill records an expense.'
      );
      return;
    }
    setPayingBill(bill);
  }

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
          title="Bills"
          subtitle={`${bills.length} recurring bill${bills.length === 1 ? '' : 's'}`}
          onBack={() => router.back()}
          right={
            <Pressable
              onPress={() => {
                setEditingBill(null);
                setBillModalVisible(true);
              }}
              style={[styles.addBtn, { backgroundColor: palette.accent }]}>
              <Ionicons name="add" size={18} color={palette.onAccent} />
              <Text style={[styles.addBtnText, { color: palette.onAccent }]}>Add</Text>
            </Pressable>
          }
        />

        <View style={styles.body}>
          {isLoading ? (
            <SkeletonListCard rows={4} />
          ) : error ? (
            <Card>
              <EmptyState
                icon="alert-circle-outline"
                title="Could not load bills"
                subtitle={error instanceof Error ? error.message : 'Please try again.'}
                actionTitle="Retry"
                onAction={() => refetch()}
              />
            </Card>
          ) : bills.length === 0 ? (
            <Card>
              <EmptyState
                icon="receipt-outline"
                title="No bills tracked"
                subtitle="Add rent, internet, or utility bills to get reminded and pay in one tap."
                actionTitle="Add bill"
                onAction={() => {
                  setEditingBill(null);
                  setBillModalVisible(true);
                }}
              />
            </Card>
          ) : (
            <Card style={styles.listCard}>
              {bills.map((bill, idx) => {
                const due = parseISO(bill.next_due_date);
                const daysLeft = differenceInCalendarDays(due, new Date());
                const statusLabel =
                  daysLeft < 0
                    ? `${Math.abs(daysLeft)}d overdue`
                    : daysLeft === 0
                      ? 'Due today'
                      : `Due in ${daysLeft}d`;
                const statusColor =
                  daysLeft < 0
                    ? palette.expense
                    : daysLeft <= 3
                      ? palette.warning
                      : palette.textSecondary;

                return (
                  <View
                    key={bill.id}
                    style={[
                      styles.itemRow,
                      idx > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: palette.border,
                      },
                    ]}>
                    <Pressable
                      style={styles.rowMain}
                      onPress={() => {
                        setEditingBill(bill);
                        setBillModalVisible(true);
                      }}>
                      <View style={[styles.iconBox, { backgroundColor: palette.surfaceMuted }]}>
                        <Ionicons name="receipt-outline" size={19} color={palette.textSecondary} />
                      </View>
                      <View style={styles.rowText}>
                        <Text style={[styles.rowTitle, { color: palette.text }]} numberOfLines={1}>
                          {bill.name}
                        </Text>
                        <Text style={[styles.rowMeta, { color: statusColor }]}>
                          {statusLabel} • {format(due, 'd MMM yyyy')}
                        </Text>
                      </View>
                    </Pressable>

                    <View style={styles.billRight}>
                      <MoneyText
                        amount={bill.amount}
                        currency={currency}
                        hidden={hideBalances}
                        style={[styles.billAmount, { color: palette.text }]}
                      />
                      <Pressable
                        onPress={() => openPayBill(bill)}
                        style={[styles.payBtn, { backgroundColor: palette.accentSoft }]}>
                        <Text style={[styles.payText, { color: palette.accent }]}>Pay</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </Card>
          )}
        </View>
      </ScrollView>

      <BillModal
        visible={billModalVisible}
        editing={editingBill}
        currency={currency}
        onClose={() => setBillModalVisible(false)}
      />
      <PayBillModal
        visible={Boolean(payingBill)}
        bill={payingBill}
        accounts={accounts}
        categories={categories}
        currency={currency}
        onClose={() => setPayingBill(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingBottom: 32 },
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
  listCard: { paddingVertical: Spacing.xs, gap: 0 },
  itemRow: {
    minHeight: TouchTarget.minHeight + 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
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
  billRight: { alignItems: 'flex-end', gap: 6 },
  billAmount: { fontSize: 15, fontFamily: FontFamily.bold },
  payBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 9,
  },
  payText: { fontSize: 12, fontFamily: FontFamily.bold },
});
