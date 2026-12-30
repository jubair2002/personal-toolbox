import Ionicons from '@expo/vector-icons/Ionicons';
import { addDays, format, isToday, parseISO } from 'date-fns';
import { router } from 'expo-router';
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

import { Avatar } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRow } from '@/components/ui/list-row';
import { MoneyText } from '@/components/ui/money-text';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonListCard } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { FontFamily, Radius, Spacing, TouchTarget } from '@/constants/design';
import { useBills } from '@/features/bills/hooks';
import type { TransactionType } from '@/features/expenses/constants';
import {
  useAccounts,
  useCategories,
  useMonthTransactions,
  useRecentTransactions,
  useSeedStarterFinance,
  type Transaction,
} from '@/features/expenses/hooks';
import { TransactionModal } from '@/features/expenses/transaction-modal';
import { TransactionRow } from '@/features/expenses/transaction-row';
import { useMonitors } from '@/features/monitor/hooks';
import { useAvatarUrl, useProfile } from '@/features/profile/use-profile';
import { useTasks, useToggleTask, type Task } from '@/features/tasks/hooks';
import { TaskModal } from '@/features/tasks/task-modal';
import { usePalette } from '@/hooks/use-palette';
import { useAuth } from '@/lib/auth';
import { usePreferences } from '@/lib/preferences';

function greetingForHour(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeScreen() {
  const palette = usePalette();
  const toast = useToast();
  const { user } = useAuth();
  const { hideBalances, toggleHideBalances } = usePreferences();
  const { data: profile, refetch: refetchProfile } = useProfile();
  const { data: avatarUrl } = useAvatarUrl(profile?.avatar_path);
  const { data: monitors = [], refetch: refetchMonitors } = useMonitors();
  const {
    data: accounts = [],
    isLoading: accountsLoading,
    refetch: refetchAccounts,
    isRefetching: refetchingAccounts,
  } = useAccounts();
  const { data: categories = [], refetch: refetchCategories } = useCategories();
  const currentMonth = useMemo(() => new Date(), []);
  const { data: monthTxs = [], refetch: refetchMonth } = useMonthTransactions(currentMonth);
  const {
    data: recentTxs = [],
    isLoading: recentLoading,
    refetch: refetchRecent,
  } = useRecentTransactions(5);
  const { data: tasks = [], refetch: refetchTasks } = useTasks();
  const { data: bills = [], refetch: refetchBills } = useBills();
  const toggleTask = useToggleTask();
  const seedStarter = useSeedStarterFinance();

  const [txModalVisible, setTxModalVisible] = useState(false);
  const [txModalType, setTxModalType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const [taskModalVisible, setTaskModalVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [renderedAt] = useState(() => Date.now());

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'there';
  const currency = profile?.currency || 'BDT';
  const greeting = `${greetingForHour(new Date().getHours())}, ${displayName}`;

  const totalBalance = accounts.reduce((sum, acc) => sum + acc.current_balance, 0);
  const monthIncome = monthTxs
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + Number(tx.amount), 0);
  const monthExpense = monthTxs
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + Number(tx.amount), 0);

  const overdueTasks = tasks.filter(
    (t) => !t.done_at && t.due_at && parseISO(t.due_at).getTime() < renderedAt
  );
  const todayTasks = tasks.filter(
    (t) => !t.done_at && t.due_at && isToday(parseISO(t.due_at))
  );

  const sevenDaysAhead = format(addDays(new Date(), 7), 'yyyy-MM-dd');
  const billsDueSoon = bills.filter(
    (b) => b.status === 'active' && b.next_due_date <= sevenDaysAhead
  );
  const sitesDown = monitors.filter((m) => m.active && m.last_status === 'down');

  const attentionCount = overdueTasks.length + billsDueSoon.length + sitesDown.length;

  const accountsById = useMemo(
    () => new Map(accounts.map((acc) => [acc.id, acc])),
    [accounts]
  );
  const categoriesById = useMemo(
    () => new Map(categories.map((cat) => [cat.id, cat])),
    [categories]
  );

  function openNewTx(type: TransactionType) {
    if (accounts.length === 0) {
      Alert.alert('Set up accounts first', 'Add an account before recording transactions.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Add starter setup',
          onPress: () =>
            seedStarter.mutate('both', {
              onSuccess: () => toast.success('Starter accounts and categories added.'),
              onError: (err) =>
                toast.error(err instanceof Error ? err.message : 'Setup failed.'),
            }),
        },
      ]);
      return;
    }
    setEditingTx(null);
    setTxModalType(type);
    setTxModalVisible(true);
  }

  function handleRefresh() {
    refetchProfile();
    refetchAccounts();
    refetchCategories();
    refetchMonth();
    refetchRecent();
    refetchTasks();
    refetchBills();
    refetchMonitors();
  }

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refetchingAccounts}
            onRefresh={handleRefresh}
            tintColor={palette.accent}
          />
        }>
        <PageHeader
          title={greeting}
          subtitle={format(currentMonth, 'EEEE, d MMMM yyyy')}
          right={<Avatar uri={avatarUrl} name={displayName} size={42} />}
        />

        <View style={styles.body}>
          {/* Highlighted flat ledger balance surface — no gradients */}
          <View
            style={[
              styles.balanceCard,
              {
                backgroundColor: palette.heroStart,
                borderColor: palette.heroStart,
              },
            ]}>
            <View style={styles.balanceTop}>
              <Text style={styles.balanceLabel}>Total balance</Text>
              <Pressable
                onPress={toggleHideBalances}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={hideBalances ? 'Show balances' : 'Hide balances'}
                style={styles.hideBtn}>
                <Ionicons
                  name={hideBalances ? 'eye-outline' : 'eye-off-outline'}
                  size={16}
                  color="#FFFFFF"
                />
                <Text style={styles.hideText}>{hideBalances ? 'Show' : 'Hide'}</Text>
              </Pressable>
            </View>

            <MoneyText
              amount={totalBalance}
              currency={currency}
              hidden={hideBalances}
              style={styles.balanceValue}
            />

            <View style={styles.balanceSplit}>
              <Pressable
                onPress={() => router.navigate('/(tabs)/money')}
                style={styles.splitCol}>
                <View style={styles.splitLabelRow}>
                  <Ionicons name="arrow-down-outline" size={13} color="rgba(255,255,255,0.82)" />
                  <Text style={styles.splitLabel}>In this month</Text>
                </View>
                <MoneyText
                  amount={monthIncome}
                  currency={currency}
                  hidden={hideBalances}
                  prefix="+"
                  style={styles.splitValue}
                />
              </Pressable>
              <View style={styles.splitDivider} />
              <Pressable
                onPress={() => router.navigate('/(tabs)/money')}
                style={styles.splitCol}>
                <View style={styles.splitLabelRow}>
                  <Ionicons name="arrow-up-outline" size={13} color="rgba(255,255,255,0.82)" />
                  <Text style={styles.splitLabel}>Spent this month</Text>
                </View>
                <MoneyText
                  amount={monthExpense}
                  currency={currency}
                  hidden={hideBalances}
                  prefix="-"
                  style={styles.splitValue}
                />
              </Pressable>
            </View>
          </View>

          {/* Three direct shortcuts */}
            <View style={styles.actionRow}>
              {(
                [
                  {
                    label: 'Add expense',
                    icon: 'remove-circle-outline',
                    color: palette.expense,
                    onPress: () => openNewTx('expense'),
                  },
                  {
                    label: 'Add income',
                    icon: 'add-circle-outline',
                    color: palette.income,
                    onPress: () => openNewTx('income'),
                  },
                  {
                    label: 'Add task',
                    icon: 'checkbox-outline',
                    color: palette.accent,
                    onPress: () => {
                      setEditingTask(null);
                      setTaskModalVisible(true);
                    },
                  },
                ] as const
              ).map((item) => (
                <Pressable
                  key={item.label}
                  onPress={item.onPress}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.actionBtn,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      opacity: pressed ? 0.72 : 1,
                    },
                  ]}>
                  <Ionicons name={item.icon} size={20} color={item.color} />
                  <Text style={[styles.actionLabel, { color: palette.text }]} numberOfLines={1}>
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* Needs attention — hidden when empty */}
            {attentionCount > 0 ? (
              <Card style={styles.listCard}>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  Needs attention
                </Text>
                {overdueTasks.length > 0 ? (
                  <ListRow
                    icon="alert-circle-outline"
                    iconColor={palette.expense}
                    iconBg={palette.expenseSoft}
                    title={`${overdueTasks.length} overdue task${overdueTasks.length === 1 ? '' : 's'}`}
                    subtitle="Tap to review in Tasks"
                    showChevron
                    onPress={() => router.navigate('/(tabs)/tasks')}
                  />
                ) : null}
                {billsDueSoon.length > 0 ? (
                  <ListRow
                    icon="receipt-outline"
                    iconColor={palette.warning}
                    iconBg={palette.warningSoft}
                    title={`${billsDueSoon.length} bill/sub${billsDueSoon.length === 1 ? '' : 's'} due soon`}
                    subtitle="Active items due within 7 days"
                    showChevron
                    showDivider={overdueTasks.length > 0}
                    onPress={() =>
                      router.push(
                        billsDueSoon.every((b) => b.kind === 'subscription')
                          ? '/tools/subscriptions'
                          : '/tools/bills'
                      )
                    }
                  />
                ) : null}
                {sitesDown.length > 0 ? (
                  <ListRow
                    icon="globe-outline"
                    iconColor={palette.expense}
                    iconBg={palette.expenseSoft}
                    title={`${sitesDown.length} site${sitesDown.length === 1 ? '' : 's'} down`}
                    subtitle={sitesDown.map((s) => s.name).join(', ')}
                    showChevron
                    showDivider={overdueTasks.length > 0 || billsDueSoon.length > 0}
                    onPress={() => router.push('/tools/monitor')}
                  />
                ) : null}
              </Card>
            ) : null}

            {/* Today's tasks */}
            <Card style={styles.listCard}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>Today</Text>
                <Pressable onPress={() => router.navigate('/(tabs)/tasks')} hitSlop={8}>
                  <Text style={[styles.seeAll, { color: palette.accent }]}>See all</Text>
                </Pressable>
              </View>
              {todayTasks.length === 0 ? (
                <Text style={[styles.emptyInline, { color: palette.textSecondary }]}>
                  No tasks scheduled for today.
                </Text>
              ) : (
                todayTasks.slice(0, 5).map((task, idx) => {
                  const done = Boolean(task.done_at);
                  const dueLabel = task.due_at
                    ? format(parseISO(task.due_at), 'h:mm a')
                    : undefined;
                  return (
                    <View
                      key={task.id}
                      style={[
                        styles.taskRow,
                        idx > 0 && {
                          borderTopWidth: StyleSheet.hairlineWidth,
                          borderTopColor: palette.border,
                        },
                      ]}>
                      <Pressable
                        onPress={() => toggleTask.mutate(task)}
                        hitSlop={10}
                        accessibilityLabel={`Mark ${task.title} complete`}
                        style={[
                          styles.circleCheck,
                          {
                            borderColor: done ? palette.accent : palette.textSecondary,
                            backgroundColor: done ? palette.accent : 'transparent',
                          },
                        ]}>
                        {done ? <Ionicons name="checkmark" size={14} color={palette.onAccent} /> : null}
                      </Pressable>
                      <Pressable
                        style={styles.taskMid}
                        onPress={() => {
                          setEditingTask(task);
                          setTaskModalVisible(true);
                        }}>
                        <Text numberOfLines={1} style={[styles.taskTitle, { color: palette.text }]}>
                          {task.title}
                        </Text>
                        {dueLabel ? (
                          <Text style={[styles.taskMeta, { color: palette.textSecondary }]}>
                            {dueLabel}
                          </Text>
                        ) : null}
                      </Pressable>
                    </View>
                  );
                })
              )}
            </Card>

            {/* Recent transactions (5) */}
            <Card style={styles.listCard}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  Recent transactions
                </Text>
                {recentTxs.length > 0 ? (
                  <Pressable onPress={() => router.navigate('/(tabs)/money')} hitSlop={8}>
                    <Text style={[styles.seeAll, { color: palette.accent }]}>View all</Text>
                  </Pressable>
                ) : null}
              </View>

              {accountsLoading || recentLoading ? (
                <SkeletonListCard rows={3} />
              ) : accounts.length === 0 ? (
                <EmptyState
                  icon="wallet-outline"
                  title="Set up your accounts"
                  subtitle="Add Cash, bKash/Nagad, Bank, and common categories in one tap."
                  actionTitle="Add starter setup"
                  actionLoading={seedStarter.isPending}
                  onAction={() =>
                    seedStarter.mutate('both', {
                      onSuccess: () => toast.success('Starter setup added.'),
                      onError: (err) =>
                        toast.error(err instanceof Error ? err.message : 'Please try again.'),
                    })
                  }
                />
              ) : recentTxs.length === 0 ? (
                <EmptyState
                  icon="receipt-outline"
                  title="No transactions yet"
                  subtitle="Use Add expense or Add income above to start your ledger."
                />
              ) : (
                <View>
                  {recentTxs.slice(0, 5).map((tx, idx) => (
                    <View
                      key={tx.id}
                      style={[
                        idx > 0 && {
                          borderTopWidth: StyleSheet.hairlineWidth,
                          borderTopColor: palette.border,
                        },
                      ]}>
                      <TransactionRow
                        tx={tx}
                        accountsById={accountsById}
                        categoriesById={categoriesById}
                        currency={currency}
                        hideAmount={hideBalances}
                        onPress={(item) => {
                          setEditingTx(item);
                          setTxModalType(item.type as TransactionType);
                          setTxModalVisible(true);
                        }}
                      />
                    </View>
                  ))}
                </View>
              )}
            </Card>
        </View>
      </ScrollView>

      <TransactionModal
        visible={txModalVisible}
        editing={editingTx}
        defaultType={txModalType}
        accounts={accounts}
        categories={categories}
        currency={currency}
        onClose={() => setTxModalVisible(false)}
      />
      <TaskModal
        visible={taskModalVisible}
        editing={editingTask}
        onClose={() => setTaskModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingBottom: 112 },
  body: {
    paddingHorizontal: Spacing.screenPadding,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  balanceCard: {
    borderRadius: Radius.card + 2,
    borderWidth: 1,
    padding: Spacing.xl - 2,
    gap: Spacing.md,
  },
  balanceTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  balanceLabel: {
    color: 'rgba(255,255,255,0.86)',
    fontSize: 13,
    fontFamily: FontFamily.semibold,
  },
  hideBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.chip,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  hideText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: FontFamily.semibold,
  },
  balanceValue: {
    color: '#FFFFFF',
    fontSize: 34,
    lineHeight: 40,
    fontFamily: FontFamily.bold,
    letterSpacing: -0.6,
  },
  balanceSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.24)',
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  splitCol: {
    flex: 1,
    gap: 3,
  },
  splitLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  splitDivider: {
    width: StyleSheet.hairlineWidth,
    height: 34,
    backgroundColor: 'rgba(255,255,255,0.24)',
  },
  splitLabel: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 12,
    fontFamily: FontFamily.medium,
  },
  splitValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: FontFamily.bold,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionBtn: {
    flex: 1,
    minHeight: TouchTarget.minHeight + 16,
    borderRadius: Radius.card,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xs,
    gap: Spacing.xs,
  },
  actionLabel: {
    fontSize: 12,
    fontFamily: FontFamily.semibold,
  },
  listCard: {
    paddingVertical: Spacing.md,
    gap: Spacing.xs,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.xs,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: FontFamily.bold,
  },
  seeAll: {
    fontSize: 13,
    fontFamily: FontFamily.semibold,
  },
  emptyInline: {
    fontSize: 14,
    fontFamily: FontFamily.medium,
    paddingVertical: Spacing.sm,
  },
  taskRow: {
    minHeight: TouchTarget.minHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  circleCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskMid: {
    flex: 1,
    gap: 2,
  },
  taskTitle: {
    fontSize: 15,
    fontFamily: FontFamily.semibold,
  },
  taskMeta: {
    fontSize: 12,
    fontFamily: FontFamily.medium,
  },
});
