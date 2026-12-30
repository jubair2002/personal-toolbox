import Ionicons from '@expo/vector-icons/Ionicons';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useMemo, useState } from 'react';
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
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterChips } from '@/components/ui/filter-chips';
import { MoneyText } from '@/components/ui/money-text';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonListCard } from '@/components/ui/skeleton';
import { StatTile } from '@/components/ui/stat-tile';
import { useToast } from '@/components/ui/toast';
import { FontFamily, Radius, Spacing, TouchTarget } from '@/constants/design';
import { BillModal } from '@/features/bills/bill-modal';
import {
  cycleLabel,
  subscriptionTotals,
  useBills,
  useDeleteBill,
  useSetBillStatus,
  type Bill,
  type BillStatus,
} from '@/features/bills/hooks';
import { PayBillModal } from '@/features/bills/pay-bill-modal';
import { useAccounts, useCategories } from '@/features/expenses/hooks';
import { useProfile } from '@/features/profile/use-profile';
import { usePalette } from '@/hooks/use-palette';
import { formatMoney } from '@/lib/money';
import { usePreferences } from '@/lib/preferences';

type SubFilter = 'active' | 'paused' | 'cancelled' | 'all';

export default function SubscriptionsToolScreen() {
  const palette = usePalette();
  const toast = useToast();
  const { hideBalances } = usePreferences();
  const { data: profile } = useProfile();
  const currency = profile?.currency || 'BDT';

  const { data: allBills = [], isLoading, error, refetch, isRefetching } = useBills();
  const { data: accounts = [] } = useAccounts();
  const { data: categories = [] } = useCategories();
  const setStatus = useSetBillStatus();
  const deleteBill = useDeleteBill();

  const [filter, setFilter] = useState<SubFilter>('active');
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Bill | null>(null);
  const [paying, setPaying] = useState<Bill | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Bill | null>(null);

  const subscriptions = useMemo(
    () =>
      allBills
        .filter((b) => b.kind === 'subscription')
        .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date)),
    [allBills]
  );

  const totals = useMemo(() => subscriptionTotals(subscriptions), [subscriptions]);

  const counts = useMemo(
    () => ({
      active: subscriptions.filter((s) => s.status === 'active').length,
      paused: subscriptions.filter((s) => s.status === 'paused').length,
      cancelled: subscriptions.filter((s) => s.status === 'cancelled').length,
    }),
    [subscriptions]
  );

  const visibleSubs = subscriptions.filter((s) => filter === 'all' || s.status === filter);

  function openMarkPaid(sub: Bill) {
    if (sub.status === 'cancelled') {
      toast.warning('Cannot pay a cancelled subscription.');
      return;
    }
    if (accounts.length === 0) {
      Alert.alert(
        'No account yet',
        'Add an account in Money first so marking this paid records an expense.'
      );
      return;
    }
    setPaying(sub);
  }

  function changeStatus(sub: Bill, next: BillStatus) {
    setStatus.mutate(
      { id: sub.id, status: next },
      {
        onSuccess: (res) => {
          const msg =
            next === 'paused'
              ? 'Subscription paused (no reminders).'
              : next === 'cancelled'
                ? 'Subscription cancelled (no reminders).'
                : 'Subscription resumed.';
          toast.success(res.offline ? `${msg} (queued offline)` : msg);
        },
        onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed.'),
      }
    );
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
          title="Subscriptions"
          subtitle={`${counts.active} active`}
          onBack={() => router.back()}
          right={
            <Pressable
              onPress={() => {
                setEditing(null);
                setModalVisible(true);
              }}
              style={[styles.addBtn, { backgroundColor: palette.accent }]}>
              <Ionicons name="add" size={18} color={palette.onAccent} />
              <Text style={[styles.addBtnText, { color: palette.onAccent }]}>Add</Text>
            </Pressable>
          }
        />

        <View style={styles.body}>
          <View style={styles.tileRow}>
            <StatTile
              label="Monthly total"
              value={hideBalances ? '••••' : formatMoney(totals.monthly, currency)}
              hint={`${totals.activeCount} active`}
              tone="accent"
            />
            <StatTile
              label="Yearly total"
              value={hideBalances ? '••••' : formatMoney(totals.yearly, currency)}
              hint="Active only"
            />
          </View>

          <FilterChips<SubFilter>
            options={[
              { value: 'active', label: 'Active', count: counts.active },
              { value: 'paused', label: 'Paused', count: counts.paused },
              { value: 'cancelled', label: 'Cancelled', count: counts.cancelled },
              { value: 'all', label: 'All' },
            ]}
            value={filter}
            onChange={setFilter}
            scrollable
          />

          {isLoading ? (
            <SkeletonListCard rows={4} />
          ) : error ? (
            <Card>
              <EmptyState
                icon="alert-circle-outline"
                title="Could not load subscriptions"
                subtitle={error instanceof Error ? error.message : 'Please try again.'}
                actionTitle="Retry"
                onAction={() => refetch()}
              />
            </Card>
          ) : visibleSubs.length === 0 ? (
            <Card>
              <EmptyState
                icon="repeat-outline"
                title={filter === 'active' ? 'No active subscriptions' : `No ${filter} subscriptions`}
                subtitle="Track streaming, cloud, software, and memberships in one place."
                actionTitle={filter === 'active' || filter === 'all' ? 'Add subscription' : undefined}
                onAction={
                  filter === 'active' || filter === 'all'
                    ? () => {
                        setEditing(null);
                        setModalVisible(true);
                      }
                    : undefined
                }
              />
            </Card>
          ) : (
            <Card style={styles.listCard}>
              {visibleSubs.map((sub, idx) => {
                const due = parseISO(sub.next_due_date);
                const daysLeft = differenceInCalendarDays(due, new Date());
                const isActive = sub.status === 'active';
                const statusColor =
                  sub.status === 'cancelled'
                    ? palette.expense
                    : sub.status === 'paused'
                      ? palette.warning
                      : daysLeft < 0
                        ? palette.expense
                        : daysLeft <= 3
                          ? palette.warning
                          : palette.textSecondary;

                const dueText = !isActive
                  ? sub.status === 'paused'
                    ? 'Paused'
                    : 'Cancelled'
                  : daysLeft < 0
                    ? `${Math.abs(daysLeft)}d overdue`
                    : daysLeft === 0
                      ? 'Renews today'
                      : `In ${daysLeft}d`;

                return (
                  <View
                    key={sub.id}
                    style={[
                      styles.itemBlock,
                      idx > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: palette.border,
                      },
                    ]}>
                    <Pressable
                      onPress={() => {
                        setEditing(sub);
                        setModalVisible(true);
                      }}
                      style={styles.rowTop}>
                      <View style={[styles.iconBox, { backgroundColor: palette.surfaceMuted }]}>
                        <Ionicons
                          name={
                            sub.status === 'paused'
                              ? 'pause-outline'
                              : sub.status === 'cancelled'
                                ? 'close-circle-outline'
                                : 'card-outline'
                          }
                          size={19}
                          color={isActive ? palette.accent : statusColor}
                        />
                      </View>
                      <View style={styles.rowText}>
                        <Text style={[styles.rowTitle, { color: palette.text }]} numberOfLines={1}>
                          {sub.name}
                        </Text>
                        <Text style={[styles.rowMeta, { color: statusColor }]}>
                          {cycleLabel(sub.repeat_rule)} • {dueText}
                          {isActive ? ` (${format(due, 'd MMM')})` : ''}
                          {sub.category ? ` • ${sub.category}` : ''}
                        </Text>
                      </View>
                      <View style={styles.priceCol}>
                        <MoneyText
                          amount={sub.amount}
                          currency={currency}
                          hidden={hideBalances}
                          style={[
                            styles.price,
                            { color: isActive ? palette.text : palette.textSecondary },
                          ]}
                        />
                        {sub.foreign_amount != null && sub.foreign_currency ? (
                          <Text style={[styles.foreignMeta, { color: palette.textSecondary }]}>
                            {hideBalances
                              ? '••'
                              : `${Number(sub.foreign_amount).toFixed(2)} ${sub.foreign_currency}`}
                          </Text>
                        ) : null}
                      </View>
                    </Pressable>

                    {sub.cancel_note ? (
                      <Text
                        numberOfLines={2}
                        style={[styles.cancelNote, { color: palette.textSecondary }]}>
                        Cancel tip: {sub.cancel_note}
                      </Text>
                    ) : null}

                    <View style={styles.actionBar}>
                      {sub.status !== 'cancelled' ? (
                        <Pressable
                          onPress={() => openMarkPaid(sub)}
                          style={[styles.smallBtn, { backgroundColor: palette.accentSoft }]}>
                          <Text style={[styles.smallBtnText, { color: palette.accent }]}>
                            Mark paid
                          </Text>
                        </Pressable>
                      ) : null}

                      {sub.status === 'active' ? (
                        <Pressable
                          onPress={() => changeStatus(sub, 'paused')}
                          style={[styles.smallBtn, { backgroundColor: palette.surfaceMuted }]}>
                          <Text style={[styles.smallBtnText, { color: palette.text }]}>Pause</Text>
                        </Pressable>
                      ) : (
                        <Pressable
                          onPress={() => changeStatus(sub, 'active')}
                          style={[styles.smallBtn, { backgroundColor: palette.incomeSoft }]}>
                          <Text style={[styles.smallBtnText, { color: palette.income }]}>
                            Resume
                          </Text>
                        </Pressable>
                      )}

                      {sub.status !== 'cancelled' ? (
                        <Pressable
                          onPress={() => changeStatus(sub, 'cancelled')}
                          style={[styles.smallBtn, { backgroundColor: palette.surfaceMuted }]}>
                          <Text style={[styles.smallBtnText, { color: palette.warning }]}>
                            Cancel
                          </Text>
                        </Pressable>
                      ) : null}

                      {sub.website_url ? (
                        <Pressable
                          onPress={() => WebBrowser.openBrowserAsync(sub.website_url)}
                          hitSlop={8}
                          accessibilityLabel={`Open ${sub.name} website`}
                          style={styles.iconAction}>
                          <Ionicons name="open-outline" size={17} color={palette.textSecondary} />
                        </Pressable>
                      ) : null}

                      <Pressable
                        onPress={() => setConfirmDelete(sub)}
                        hitSlop={8}
                        accessibilityLabel={`Delete ${sub.name}`}
                        style={styles.iconAction}>
                        <Ionicons name="trash-outline" size={17} color={palette.expense} />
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
        visible={modalVisible}
        editing={editing}
        currency={currency}
        defaultKind="subscription"
        onClose={() => setModalVisible(false)}
      />

      <PayBillModal
        visible={Boolean(paying)}
        bill={paying}
        accounts={accounts}
        categories={categories}
        currency={currency}
        onClose={() => setPaying(null)}
      />

      <ConfirmDialog
        visible={Boolean(confirmDelete)}
        title="Delete subscription?"
        message={`Remove "${confirmDelete?.name ?? ''}"?`}
        confirmLabel="Delete"
        destructive
        loading={deleteBill.isPending}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (!confirmDelete) return;
          deleteBill.mutate(confirmDelete.id, {
            onSuccess: (res) => {
              setConfirmDelete(null);
              toast.success(res.offline ? 'Deleted offline.' : 'Subscription deleted.');
            },
            onError: (err) => toast.error(err instanceof Error ? err.message : 'Delete failed.'),
          });
        }}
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
  tileRow: { flexDirection: 'row', gap: Spacing.md },
  listCard: { paddingVertical: Spacing.xs, gap: 0 },
  itemBlock: { paddingVertical: Spacing.md, gap: Spacing.sm },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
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
  rowMeta: { fontSize: 12, fontFamily: FontFamily.medium },
  priceCol: { alignItems: 'flex-end', gap: 1 },
  price: { fontSize: 15, fontFamily: FontFamily.bold },
  foreignMeta: { fontSize: 11, fontFamily: FontFamily.medium },
  cancelNote: { fontSize: 12, fontFamily: FontFamily.medium, paddingLeft: 52 },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingLeft: 52,
  },
  smallBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
  },
  smallBtnText: { fontSize: 12, fontFamily: FontFamily.bold },
  iconAction: {
    padding: 6,
  },
});
