import Ionicons from '@expo/vector-icons/Ionicons';
import { format } from 'date-fns';
import { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterChips } from '@/components/ui/filter-chips';
import { ListRow } from '@/components/ui/list-row';
import { MoneyText } from '@/components/ui/money-text';
import { PageHeader } from '@/components/ui/page-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SkeletonListCard } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { FontFamily, Radius, Spacing, TouchTarget } from '@/constants/design';
import { AccountModal } from '@/features/expenses/account-modal';
import { CategoryModal } from '@/features/expenses/category-modal';
import { ChartsSection } from '@/features/expenses/charts-section';
import {
  accountTypeMeta,
  type CategoryKind,
  type TransactionType,
} from '@/features/expenses/constants';
import {
  useAccounts,
  useCategories,
  useMonthTransactions,
  useSeedStarterFinance,
  useSixMonthTransactions,
  type AccountBalance,
  type Category,
  type Transaction,
} from '@/features/expenses/hooks';
import { TransactionModal } from '@/features/expenses/transaction-modal';
import { TransactionRow } from '@/features/expenses/transaction-row';
import { useProfile } from '@/features/profile/use-profile';
import { usePalette } from '@/hooks/use-palette';
import { exportRowsAsCsv } from '@/lib/csv-export';
import { formatTxDateHeading, monthBounds, shiftMonth } from '@/lib/dates';
import { usePreferences } from '@/lib/preferences';

type MoneySection = 'activity' | 'accounts' | 'budgets' | 'reports';
type TxFilter = 'all' | TransactionType;

export default function MoneyScreen() {
  const palette = usePalette();
  const toast = useToast();
  const { hideBalances, toggleHideBalances } = usePreferences();
  const { data: profile } = useProfile();
  const currency = profile?.currency || 'BDT';

  const [section, setSection] = useState<MoneySection>('activity');
  const [monthDate, setMonthDate] = useState(() => new Date());
  const [txFilter, setTxFilter] = useState<TxFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [txModalVisible, setTxModalVisible] = useState(false);
  const [txModalType, setTxModalType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const [accountModalVisible, setAccountModalVisible] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AccountBalance | null>(null);

  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryDefaultKind, setCategoryDefaultKind] = useState<CategoryKind>('expense');

  const {
    data: accounts = [],
    isLoading: accountsLoading,
    error: accountsError,
    refetch: refetchAccounts,
    isRefetching: refetchingAccounts,
  } = useAccounts();
  const { data: categories = [], refetch: refetchCategories } = useCategories();
  const {
    data: monthTxs = [],
    isLoading: txLoading,
    error: txError,
    refetch: refetchMonthTxs,
  } = useMonthTransactions(monthDate);
  const { data: sixMonthTxs = [], refetch: refetchSixMonth } =
    useSixMonthTransactions(monthDate);
  const seedStarter = useSeedStarterFinance();

  const bounds = monthBounds(monthDate);

  const totalBalance = accounts.reduce((sum, acc) => sum + acc.current_balance, 0);
  const monthIncome = monthTxs
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + Number(tx.amount), 0);
  const monthExpense = monthTxs
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + Number(tx.amount), 0);
  const monthNet = monthIncome - monthExpense;

  const accountsById = useMemo(
    () => new Map(accounts.map((acc) => [acc.id, acc])),
    [accounts]
  );
  const categoriesById = useMemo(
    () => new Map(categories.map((cat) => [cat.id, cat])),
    [categories]
  );

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.kind === 'expense'),
    [categories]
  );
  const incomeCategories = useMemo(
    () => categories.filter((c) => c.kind === 'income'),
    [categories]
  );

  const expenseByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of monthTxs) {
      if (tx.type === 'expense' && tx.category_id) {
        map.set(tx.category_id, (map.get(tx.category_id) ?? 0) + Number(tx.amount));
      }
    }
    return map;
  }, [monthTxs]);

  const totalBudgeted = expenseCategories.reduce(
    (sum, cat) => sum + Number(cat.monthly_budget ?? 0),
    0
  );
  const totalBudgetedSpent = expenseCategories.reduce((sum, cat) => {
    const limit = Number(cat.monthly_budget ?? 0);
    return limit > 0 ? sum + (expenseByCategory.get(cat.id) ?? 0) : sum;
  }, 0);
  const totalBudgetLeft = totalBudgeted - totalBudgetedSpent;
  const overallBudgetRatio =
    totalBudgeted > 0 ? Math.min(1, totalBudgetedSpent / totalBudgeted) : 0;

  const groupedTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = monthTxs.filter((tx) => {
      if (txFilter !== 'all' && tx.type !== txFilter) return false;
      if (!q) return true;
      const cat = tx.category_id ? categoriesById.get(tx.category_id)?.name ?? '' : '';
      const acc = accountsById.get(tx.account_id)?.name ?? '';
      const toAcc = tx.to_account_id ? accountsById.get(tx.to_account_id)?.name ?? '' : '';
      const haystack = `${cat} ${acc} ${toAcc} ${tx.note ?? ''} ${tx.type}`.toLowerCase();
      return haystack.includes(q);
    });

    const groups = new Map<string, { items: Transaction[]; dayNet: number }>();
    for (const tx of filtered) {
      const dateKey = format(new Date(tx.happened_at), 'yyyy-MM-dd');
      const entry = groups.get(dateKey) ?? { items: [], dayNet: 0 };
      entry.items.push(tx);
      const amt = Number(tx.amount);
      if (tx.type === 'income') entry.dayNet += amt;
      if (tx.type === 'expense') entry.dayNet -= amt;
      groups.set(dateKey, entry);
    }

    return Array.from(groups.entries()).map(([key, val]) => ({
      key,
      title: formatTxDateHeading(val.items[0].happened_at),
      items: val.items,
      dayNet: val.dayNet,
    }));
  }, [monthTxs, txFilter, searchQuery, categoriesById, accountsById]);

  function openNewTx(type: TransactionType) {
    if (accounts.length === 0) {
      Alert.alert('Add an account first', 'Create an account before recording transactions.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Add starter setup',
          onPress: () =>
            seedStarter.mutate('both', {
              onSuccess: () => toast.success('Starter accounts and categories added.'),
              onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed.'),
            }),
        },
      ]);
      return;
    }
    setEditingTx(null);
    setTxModalType(type);
    setTxModalVisible(true);
  }

  function handleHeaderAdd() {
    if (section === 'accounts') {
      setEditingAccount(null);
      setAccountModalVisible(true);
    } else if (section === 'budgets') {
      setEditingCategory(null);
      setCategoryDefaultKind('expense');
      setCategoryModalVisible(true);
    } else {
      openNewTx('expense');
    }
  }

  const headerAddLabel =
    section === 'accounts' ? 'Account' : section === 'budgets' ? 'Budget' : 'Add';

  async function handleExportTransactionsCsv() {
    if (monthTxs.length === 0) {
      toast.warning('No transactions in this month to export.');
      return;
    }
    try {
      await exportRowsAsCsv(
        `transactions-${bounds.key}`,
        ['Date', 'Type', 'Amount', 'Account', 'To Account', 'Category', 'Note'],
        monthTxs.map((tx) => [
          tx.happened_at,
          tx.type,
          tx.amount,
          accountsById.get(tx.account_id)?.name ?? '',
          tx.to_account_id ? accountsById.get(tx.to_account_id)?.name ?? '' : '',
          tx.category_id ? categoriesById.get(tx.category_id)?.name ?? '' : '',
          tx.note ?? '',
        ])
      );
      toast.success('Exported transactions CSV.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed.');
    }
  }

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refetchingAccounts}
            onRefresh={() => {
              refetchAccounts();
              refetchCategories();
              refetchMonthTxs();
              refetchSixMonth();
            }}
            tintColor={palette.accent}
          />
        }>
        <PageHeader
          title="Money"
          subtitle={bounds.label}
          right={
            <View style={styles.headerActions}>
              <Pressable
                onPress={toggleHideBalances}
                hitSlop={6}
                accessibilityLabel={hideBalances ? 'Show amounts' : 'Hide amounts'}
                style={[
                  styles.iconBtn,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}>
                <Ionicons
                  name={hideBalances ? 'eye-outline' : 'eye-off-outline'}
                  size={18}
                  color={palette.textSecondary}
                />
              </Pressable>
              <Pressable
                onPress={handleHeaderAdd}
                style={({ pressed }) => [
                  styles.addBtn,
                  { backgroundColor: palette.accent, opacity: pressed ? 0.8 : 1 },
                ]}>
                <Ionicons name="add" size={18} color={palette.onAccent} />
                <Text style={[styles.addBtnText, { color: palette.onAccent }]}>
                  {headerAddLabel}
                </Text>
              </Pressable>
            </View>
          }
        />

        <View style={styles.body}>
          <SegmentedControl<MoneySection>
            options={[
              { value: 'activity', label: 'Activity' },
              { value: 'accounts', label: 'Accounts' },
              { value: 'budgets', label: 'Budgets' },
              { value: 'reports', label: 'Reports' },
            ]}
            value={section}
            onChange={setSection}
          />

          {/* Shared Month Selector + Summary Card for Activity, Budgets & Reports */}
          {section !== 'accounts' ? (
            <Card style={styles.summaryCard}>
              <View style={styles.monthRow}>
                <Pressable
                  onPress={() => setMonthDate((prev) => shiftMonth(prev, -1))}
                  hitSlop={8}
                  accessibilityLabel="Previous month"
                  style={[styles.monthBtn, { backgroundColor: palette.surfaceMuted }]}>
                  <Ionicons name="chevron-back" size={18} color={palette.text} />
                </Pressable>
                <Text style={[styles.monthLabel, { color: palette.text }]}>{bounds.label}</Text>
                <Pressable
                  onPress={() => setMonthDate((prev) => shiftMonth(prev, 1))}
                  hitSlop={8}
                  accessibilityLabel="Next month"
                  style={[styles.monthBtn, { backgroundColor: palette.surfaceMuted }]}>
                  <Ionicons name="chevron-forward" size={18} color={palette.text} />
                </Pressable>
              </View>

              <View style={[styles.summaryGrid, { borderTopColor: palette.border }]}>
                <View style={styles.summaryCol}>
                  <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
                    Spent
                  </Text>
                  <MoneyText
                    amount={monthExpense}
                    currency={currency}
                    hidden={hideBalances}
                    style={[styles.summaryValue, { color: palette.expense }]}
                  />
                </View>
                <View style={[styles.vDivider, { backgroundColor: palette.border }]} />
                <View style={styles.summaryCol}>
                  <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
                    Income
                  </Text>
                  <MoneyText
                    amount={monthIncome}
                    currency={currency}
                    hidden={hideBalances}
                    style={[styles.summaryValue, { color: palette.income }]}
                  />
                </View>
                <View style={[styles.vDivider, { backgroundColor: palette.border }]} />
                <View style={styles.summaryCol}>
                  <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
                    Net
                  </Text>
                  <MoneyText
                    amount={monthNet}
                    currency={currency}
                    hidden={hideBalances}
                    prefix={monthNet > 0 ? '+' : ''}
                    style={[
                      styles.summaryValue,
                      { color: monthNet >= 0 ? palette.text : palette.expense },
                    ]}
                  />
                </View>
              </View>
            </Card>
          ) : null}

          {/* ACTIVITY */}
          {section === 'activity' ? (
            <View style={styles.sectionBlock}>
              <View style={styles.quickActionRow}>
                {(
                  [
                    { type: 'expense', label: 'Expense', icon: 'arrow-up-outline', color: palette.expense },
                    { type: 'income', label: 'Income', icon: 'arrow-down-outline', color: palette.income },
                    { type: 'transfer', label: 'Transfer', icon: 'swap-horizontal-outline', color: palette.accent },
                  ] as const
                ).map((action) => (
                  <Pressable
                    key={action.type}
                    onPress={() => openNewTx(action.type)}
                    style={({ pressed }) => [
                      styles.quickBtn,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.border,
                        opacity: pressed ? 0.72 : 1,
                      },
                    ]}>
                    <Ionicons name={action.icon} size={17} color={action.color} />
                    <Text style={[styles.quickLabel, { color: palette.text }]}>
                      {action.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.searchRow}>
                <View
                  style={[
                    styles.searchWrap,
                    styles.searchFlex,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}>
                  <Ionicons name="search-outline" size={18} color={palette.textSecondary} />
                  <TextInput
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder="Search notes, categories, accounts..."
                    placeholderTextColor={palette.textSecondary}
                    style={[styles.searchInput, { color: palette.text }]}
                    returnKeyType="search"
                    autoCorrect={false}
                  />
                  {searchQuery ? (
                    <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                      <Ionicons name="close-circle" size={18} color={palette.textSecondary} />
                    </Pressable>
                  ) : null}
                </View>
                <Pressable
                  onPress={handleExportTransactionsCsv}
                  hitSlop={6}
                  accessibilityLabel="Export transactions CSV"
                  style={[
                    styles.exportBtn,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}>
                  <Ionicons name="download-outline" size={19} color={palette.textSecondary} />
                </Pressable>
              </View>

              <FilterChips<TxFilter>
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'expense', label: 'Expense' },
                  { value: 'income', label: 'Income' },
                  { value: 'transfer', label: 'Transfer' },
                ]}
                value={txFilter}
                onChange={setTxFilter}
              />

              {txLoading || accountsLoading ? (
                <SkeletonListCard rows={4} />
              ) : txError || accountsError ? (
                <Card>
                  <EmptyState
                    icon="alert-circle-outline"
                    title="Could not load activity"
                    subtitle="Check your connection and try again."
                    actionTitle="Retry"
                    onAction={() => {
                      refetchAccounts();
                      refetchMonthTxs();
                    }}
                  />
                </Card>
              ) : groupedTransactions.length === 0 ? (
                <Card>
                  <EmptyState
                    icon="receipt-outline"
                    title={searchQuery ? 'No matching transactions' : 'No transactions yet'}
                    subtitle={
                      searchQuery
                        ? 'Try a different keyword or filter.'
                        : accounts.length === 0
                          ? 'Add starter accounts and categories in one tap.'
                          : `Record an income, expense, or transfer for ${bounds.label}.`
                    }
                    actionTitle={
                      searchQuery
                        ? 'Clear search'
                        : accounts.length === 0
                          ? 'Add starter setup'
                          : 'Add expense'
                    }
                    actionLoading={seedStarter.isPending}
                    onAction={() => {
                      if (searchQuery) {
                        setSearchQuery('');
                      } else if (accounts.length === 0) {
                        seedStarter.mutate('both');
                      } else {
                        openNewTx('expense');
                      }
                    }}
                  />
                </Card>
              ) : (
                groupedTransactions.map((group) => (
                  <Card key={group.key} style={styles.groupCard}>
                    <View style={styles.groupHead}>
                      <Text style={[styles.groupTitle, { color: palette.textSecondary }]}>
                        {group.title}
                      </Text>
                      {group.dayNet !== 0 ? (
                        <MoneyText
                          amount={group.dayNet}
                          currency={currency}
                          hidden={hideBalances}
                          prefix={group.dayNet > 0 ? '+' : ''}
                          style={[
                            styles.groupTotal,
                            {
                              color:
                                group.dayNet > 0 ? palette.income : palette.textSecondary,
                            },
                          ]}
                        />
                      ) : null}
                    </View>
                    {group.items.map((tx, idx) => (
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
                  </Card>
                ))
              )}
            </View>
          ) : null}

          {/* ACCOUNTS */}
          {section === 'accounts' ? (
            <View style={styles.sectionBlock}>
              <Card style={styles.summaryCard}>
                <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
                  Total across {accounts.length} account{accounts.length === 1 ? '' : 's'}
                </Text>
                <MoneyText
                  amount={totalBalance}
                  currency={currency}
                  hidden={hideBalances}
                  style={[styles.accountsTotalValue, { color: palette.text }]}
                />
                {accounts.length >= 2 ? (
                  <Pressable
                    onPress={() => openNewTx('transfer')}
                    style={[styles.transferPill, { backgroundColor: palette.accentSoft }]}>
                    <Ionicons name="swap-horizontal-outline" size={16} color={palette.accent} />
                    <Text style={[styles.transferText, { color: palette.accent }]}>
                      Transfer between accounts
                    </Text>
                  </Pressable>
                ) : null}
              </Card>

              {accountsLoading ? (
                <SkeletonListCard rows={3} />
              ) : accounts.length === 0 ? (
                <Card>
                  <EmptyState
                    icon="wallet-outline"
                    title="No accounts yet"
                    subtitle="Add Cash, Mobile Wallet, or Bank accounts to track balances."
                    actionTitle="Add starter accounts"
                    actionLoading={seedStarter.isPending}
                    onAction={() => seedStarter.mutate('accounts')}
                  />
                </Card>
              ) : (
                <Card style={styles.listCard}>
                  {accounts.map((acc, idx) => {
                    const meta = accountTypeMeta(acc.type);
                    return (
                      <ListRow
                        key={acc.id}
                        icon={meta.icon}
                        title={acc.name}
                        subtitle={meta.label}
                        showDivider={idx > 0}
                        showChevron
                        trailing={
                          <MoneyText
                            amount={acc.current_balance}
                            currency={currency}
                            hidden={hideBalances}
                            style={[
                              styles.accountBal,
                              {
                                color:
                                  acc.current_balance < 0 ? palette.expense : palette.text,
                              },
                            ]}
                          />
                        }
                        onPress={() => {
                          setEditingAccount(acc);
                          setAccountModalVisible(true);
                        }}
                      />
                    );
                  })}
                </Card>
              )}
            </View>
          ) : null}

          {/* BUDGETS */}
          {section === 'budgets' ? (
            <View style={styles.sectionBlock}>
              {totalBudgeted > 0 ? (
                <Card style={styles.summaryCard}>
                  <View style={styles.budgetSummaryHead}>
                    <View>
                      <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
                        Monthly budget
                      </Text>
                      <MoneyText
                        amount={totalBudgeted}
                        currency={currency}
                        hidden={hideBalances}
                        style={[styles.accountsTotalValue, { color: palette.text }]}
                      />
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
                        {totalBudgetLeft >= 0 ? 'Left' : 'Over'}
                      </Text>
                      <MoneyText
                        amount={Math.abs(totalBudgetLeft)}
                        currency={currency}
                        hidden={hideBalances}
                        style={[
                          styles.budgetLeftVal,
                          { color: totalBudgetLeft >= 0 ? palette.income : palette.expense },
                        ]}
                      />
                    </View>
                  </View>
                  <View style={[styles.progressTrack, { backgroundColor: palette.surfaceMuted }]}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.round(overallBudgetRatio * 100)}%`,
                          backgroundColor:
                            totalBudgetedSpent > totalBudgeted
                              ? palette.expense
                              : overallBudgetRatio >= 0.8
                                ? palette.warning
                                : palette.income,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.budgetHint, { color: palette.textSecondary }]}>
                    Total of your expense category limits — tap any category below to edit.
                  </Text>
                </Card>
              ) : null}

              <Card style={styles.listCard}>
                <View style={styles.sectionHead}>
                  <Text style={[styles.cardTitle, { color: palette.text }]}>
                    Expense budgets
                  </Text>
                  <Pressable
                    hitSlop={8}
                    onPress={() => {
                      setEditingCategory(null);
                      setCategoryDefaultKind('expense');
                      setCategoryModalVisible(true);
                    }}>
                    <Text style={[styles.linkBtn, { color: palette.accent }]}>+ Add</Text>
                  </Pressable>
                </View>

                {expenseCategories.length === 0 ? (
                  <EmptyState
                    icon="pricetag-outline"
                    title="No expense categories"
                    subtitle="Create categories and set monthly spending limits."
                    actionTitle="Add starter setup"
                    actionLoading={seedStarter.isPending}
                    onAction={() => seedStarter.mutate('categories')}
                  />
                ) : (
                  expenseCategories.map((cat, idx) => {
                    const spent = expenseByCategory.get(cat.id) ?? 0;
                    const limit = Number(cat.monthly_budget ?? 0);
                    const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
                    const over = limit > 0 && spent > limit;
                    const warn = limit > 0 && !over && pct >= 80;
                    const barColor = over
                      ? palette.expense
                      : warn
                        ? palette.warning
                        : palette.accent;
                    const diff = limit - spent;

                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => {
                          setEditingCategory(cat);
                          setCategoryDefaultKind('expense');
                          setCategoryModalVisible(true);
                        }}
                        style={({ pressed }) => [
                          styles.budgetRow,
                          idx > 0 && {
                            borderTopWidth: StyleSheet.hairlineWidth,
                            borderTopColor: palette.border,
                          },
                          { opacity: pressed ? 0.72 : 1 },
                        ]}>
                        <View style={styles.budgetTop}>
                          <View
                            style={[styles.catIcon, { backgroundColor: palette.surfaceMuted }]}>
                            <Ionicons
                              name={cat.icon as keyof typeof Ionicons.glyphMap}
                              size={18}
                              color={palette.textSecondary}
                            />
                          </View>
                          <View style={styles.budgetMid}>
                            <Text style={[styles.catName, { color: palette.text }]}>
                              {cat.name}
                            </Text>
                            <Text style={[styles.catSub, { color: palette.textSecondary }]}>
                              {hideBalances
                                ? '••••'
                                : limit > 0
                                  ? `${spent.toFixed(0)} of ${limit.toFixed(0)} ${currency}`
                                  : `${spent.toFixed(0)} ${currency} spent • No limit`}
                            </Text>
                          </View>
                          {limit > 0 ? (
                            <View style={{ alignItems: 'flex-end' }}>
                              <Text style={[styles.catPct, { color: barColor }]}>{pct}%</Text>
                              <Text
                                style={[
                                  styles.catDiff,
                                  { color: over ? palette.expense : palette.textSecondary },
                                ]}>
                                {hideBalances
                                  ? '••'
                                  : over
                                    ? `Over ${Math.abs(diff).toFixed(0)}`
                                    : `${diff.toFixed(0)} left`}
                              </Text>
                            </View>
                          ) : null}
                          <Ionicons name="chevron-forward" size={16} color={palette.textSecondary} />
                        </View>
                        {limit > 0 ? (
                          <View
                            style={[
                              styles.progressTrack,
                              { backgroundColor: palette.surfaceMuted },
                            ]}>
                            <View
                              style={[
                                styles.progressFill,
                                {
                                  width: `${Math.min(100, pct)}%`,
                                  backgroundColor: barColor,
                                },
                              ]}
                            />
                          </View>
                        ) : null}
                      </Pressable>
                    );
                  })
                )}
              </Card>

              <Card style={styles.listCard}>
                <View style={styles.sectionHead}>
                  <Text style={[styles.cardTitle, { color: palette.text }]}>
                    Income categories
                  </Text>
                  <Pressable
                    hitSlop={8}
                    onPress={() => {
                      setEditingCategory(null);
                      setCategoryDefaultKind('income');
                      setCategoryModalVisible(true);
                    }}>
                    <Text style={[styles.linkBtn, { color: palette.accent }]}>+ Add</Text>
                  </Pressable>
                </View>

                {incomeCategories.length === 0 ? (
                  <Text style={[styles.emptyInline, { color: palette.textSecondary }]}>
                    No income categories yet.
                  </Text>
                ) : (
                  incomeCategories.map((cat, idx) => (
                    <ListRow
                      key={cat.id}
                      icon={cat.icon as keyof typeof Ionicons.glyphMap}
                      iconColor={palette.income}
                      title={cat.name}
                      showDivider={idx > 0}
                      showChevron
                      onPress={() => {
                        setEditingCategory(cat);
                        setCategoryDefaultKind('income');
                        setCategoryModalVisible(true);
                      }}
                    />
                  ))
                )}
              </Card>
            </View>
          ) : null}

          {/* REPORTS */}
          {section === 'reports' ? (
            <ChartsSection
              monthDate={monthDate}
              monthTransactions={monthTxs}
              sixMonthTransactions={sixMonthTxs}
              categoriesById={categoriesById}
              currency={currency}
              hideAmounts={hideBalances}
            />
          ) : null}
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

      <AccountModal
        visible={accountModalVisible}
        editing={editingAccount}
        currency={currency}
        onClose={() => setAccountModalVisible(false)}
      />

      <CategoryModal
        visible={categoryModalVisible}
        editing={editingCategory}
        defaultKind={categoryDefaultKind}
        currency={currency}
        onClose={() => setCategoryModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingBottom: 112 },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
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
  addBtnText: {
    fontSize: 13,
    fontFamily: FontFamily.bold,
  },
  body: {
    paddingHorizontal: Spacing.screenPadding,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  summaryCard: {
    gap: Spacing.md,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: {
    fontSize: 16,
    fontFamily: FontFamily.bold,
  },
  summaryGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
  },
  summaryCol: {
    flex: 1,
    gap: 2,
  },
  vDivider: {
    width: StyleSheet.hairlineWidth,
    height: 30,
  },
  summaryLabel: {
    fontSize: 12,
    fontFamily: FontFamily.medium,
  },
  summaryValue: {
    fontSize: 14,
    fontFamily: FontFamily.bold,
  },
  sectionBlock: {
    gap: Spacing.md,
  },
  quickActionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  quickBtn: {
    flex: 1,
    minHeight: TouchTarget.minHeight,
    borderRadius: Radius.control,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  quickLabel: {
    fontSize: 13,
    fontFamily: FontFamily.semibold,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  searchFlex: {
    flex: 1,
  },
  exportBtn: {
    width: TouchTarget.minHeight,
    height: TouchTarget.minHeight,
    borderRadius: Radius.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    minHeight: TouchTarget.minHeight,
    borderRadius: Radius.control,
    borderWidth: 1,
    paddingHorizontal: Spacing.md + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: FontFamily.medium,
    minHeight: TouchTarget.minHeight - 2,
  },
  groupCard: {
    paddingVertical: Spacing.md,
    gap: 0,
  },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  groupTitle: {
    fontSize: 12,
    fontFamily: FontFamily.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  groupTotal: {
    fontSize: 13,
    fontFamily: FontFamily.semibold,
  },
  accountsTotalValue: {
    fontSize: 32,
    lineHeight: 38,
    fontFamily: FontFamily.bold,
    letterSpacing: -0.5,
  },
  transferPill: {
    minHeight: 42,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  transferText: {
    fontSize: 14,
    fontFamily: FontFamily.semibold,
  },
  listCard: {
    paddingVertical: Spacing.sm,
    gap: 0,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
  },
  cardTitle: {
    fontSize: 17,
    fontFamily: FontFamily.bold,
  },
  linkBtn: {
    fontSize: 13,
    fontFamily: FontFamily.bold,
  },
  accountBal: {
    fontSize: 15,
    fontFamily: FontFamily.bold,
  },
  budgetSummaryHead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  budgetLeftVal: {
    fontSize: 20,
    fontFamily: FontFamily.bold,
  },
  budgetHint: {
    fontSize: 12,
    fontFamily: FontFamily.medium,
  },
  budgetRow: {
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  budgetTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  catIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetMid: {
    flex: 1,
    gap: 2,
  },
  catName: {
    fontSize: 15,
    fontFamily: FontFamily.semibold,
  },
  catSub: {
    fontSize: 13,
    fontFamily: FontFamily.medium,
  },
  catPct: {
    fontSize: 14,
    fontFamily: FontFamily.bold,
    fontVariant: ['tabular-nums'],
  },
  catDiff: {
    fontSize: 12,
    fontFamily: FontFamily.medium,
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  emptyInline: {
    fontSize: 14,
    fontFamily: FontFamily.medium,
    paddingVertical: Spacing.md,
  },
});
