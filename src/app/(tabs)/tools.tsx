import { addDays, format } from 'date-fns';
import { router } from 'expo-router';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { ListRow } from '@/components/ui/list-row';
import { PageHeader } from '@/components/ui/page-header';
import { Spacing } from '@/constants/design';
import { subscriptionTotals, useBills } from '@/features/bills/hooks';
import { useDocuments } from '@/features/documents/hooks';
import { useHabitLogs, useHabits } from '@/features/habits/hooks';
import { useLinks } from '@/features/links/hooks';
import { useLoans } from '@/features/loans/hooks';
import { useMonitors } from '@/features/monitor/hooks';
import { useNotes } from '@/features/notes/hooks';
import { useProfile } from '@/features/profile/use-profile';
import { usePalette } from '@/hooks/use-palette';
import { formatMoney } from '@/lib/money';
import { usePreferences } from '@/lib/preferences';

export default function ToolsScreen() {
  const palette = usePalette();
  const { hideBalances } = usePreferences();
  const { data: profile } = useProfile();
  const currency = profile?.currency || 'BDT';

  const { data: allBills = [], refetch: refetchBills, isRefetching: billsRefreshing } = useBills();
  const { data: links = [], refetch: refetchLinks } = useLinks();
  const { data: monitors = [], refetch: refetchMonitors } = useMonitors();
  const { data: notes = [], refetch: refetchNotes } = useNotes();
  const { data: loans = [], refetch: refetchLoans } = useLoans();
  const { data: habits = [], refetch: refetchHabits } = useHabits();
  const { data: habitLogs = [], refetch: refetchLogs } = useHabitLogs(7);
  const { data: documents = [], refetch: refetchDocs } = useDocuments();

  const sevenDaysAhead = format(addDays(new Date(), 7), 'yyyy-MM-dd');
  const billsOnly = allBills.filter((b) => b.kind === 'bill');
  const billsDueCount = billsOnly.filter(
    (b) => b.status === 'active' && b.next_due_date <= sevenDaysAhead
  ).length;
  const billsStatus =
    billsOnly.length === 0
      ? 'No bills tracked'
      : billsDueCount > 0
        ? `${billsDueCount} bill${billsDueCount === 1 ? '' : 's'} due soon`
        : `${billsOnly.length} recurring bill${billsOnly.length === 1 ? '' : 's'}`;

  const subTotals = subscriptionTotals(allBills);
  const subsStatus =
    subTotals.activeCount === 0
      ? 'No active subscriptions'
      : hideBalances
        ? `${subTotals.activeCount} active`
        : `${subTotals.activeCount} active • ${formatMoney(subTotals.monthly, currency)}/mo`;

  const unreadLinks = links.filter((l) => !l.is_read).length;
  const linksStatus =
    links.length === 0
      ? 'No saved links'
      : unreadLinks > 0
        ? `${unreadLinks} unread • ${links.length} saved`
        : `${links.length} saved`;

  const activeSites = monitors.filter((m) => m.active);
  const downSites = activeSites.filter((m) => m.last_status === 'down').length;
  const monitorStatus =
    monitors.length === 0
      ? 'No sites monitored'
      : downSites > 0
        ? `${downSites} site${downSites === 1 ? '' : 's'} down`
        : `All ${activeSites.length} active site${activeSites.length === 1 ? '' : 's'} up`;

  const pinnedNotes = notes.filter((n) => n.pinned).length;
  const notesStatus =
    notes.length === 0
      ? 'No notes yet'
      : pinnedNotes > 0
        ? `${notes.length} note${notes.length === 1 ? '' : 's'} • ${pinnedNotes} pinned`
        : `${notes.length} note${notes.length === 1 ? '' : 's'}`;

  const openLoans = loans.filter((l) => l.remaining_amount > 0).length;
  const loansStatus =
    loans.length === 0
      ? 'No active loans'
      : `${openLoans} open • ${loans.length} total`;

  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const doneHabitsToday = new Set(
    habitLogs.filter((l) => l.log_date === todayKey).map((l) => l.habit_id)
  ).size;
  const habitsStatus =
    habits.length === 0
      ? 'No habits yet'
      : `${doneHabitsToday}/${habits.length} done today`;

  const docsStatus =
    documents.length === 0
      ? 'No documents stored'
      : `${documents.length} private file${documents.length === 1 ? '' : 's'}`;

  function handleRefresh() {
    refetchBills();
    refetchLinks();
    refetchMonitors();
    refetchNotes();
    refetchLoans();
    refetchHabits();
    refetchLogs();
    refetchDocs();
  }

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={billsRefreshing}
            onRefresh={handleRefresh}
            tintColor={palette.accent}
          />
        }>
        <PageHeader title="Tools" subtitle="Utilities & records" />

        <View style={styles.body}>
          <Card style={styles.listCard}>
            <ListRow
              icon="receipt-outline"
              iconColor={billsDueCount > 0 ? palette.warning : palette.accent}
              iconBg={billsDueCount > 0 ? palette.warningSoft : palette.accentSoft}
              title="Bills"
              subtitle={billsStatus}
              showChevron
              onPress={() => router.push('/tools/bills')}
            />
            <ListRow
              icon="card-outline"
              iconColor={palette.accent}
              iconBg={palette.accentSoft}
              title="Subscriptions"
              subtitle={subsStatus}
              showDivider
              showChevron
              onPress={() => router.push('/tools/subscriptions')}
            />
            <ListRow
              icon="bookmark-outline"
              iconColor={palette.accent}
              iconBg={palette.accentSoft}
              title="Link saver"
              subtitle={linksStatus}
              showDivider
              showChevron
              onPress={() => router.push('/tools/links')}
            />
            <ListRow
              icon="pulse-outline"
              iconColor={downSites > 0 ? palette.expense : palette.income}
              iconBg={downSites > 0 ? palette.expenseSoft : palette.incomeSoft}
              title="Website Monitor"
              subtitle={monitorStatus}
              showDivider
              showChevron
              onPress={() => router.push('/tools/monitor')}
            />
            <ListRow
              icon="document-text-outline"
              iconColor={palette.accent}
              iconBg={palette.accentSoft}
              title="Notes"
              subtitle={notesStatus}
              showDivider
              showChevron
              onPress={() => router.push('/tools/notes')}
            />
            <ListRow
              icon="people-outline"
              iconColor={palette.accent}
              iconBg={palette.accentSoft}
              title="Loan Book"
              subtitle={loansStatus}
              showDivider
              showChevron
              onPress={() => router.push('/tools/loans')}
            />
            <ListRow
              icon="repeat-outline"
              iconColor={palette.income}
              iconBg={palette.incomeSoft}
              title="Habits"
              subtitle={habitsStatus}
              showDivider
              showChevron
              onPress={() => router.push('/tools/habits')}
            />
            <ListRow
              icon="folder-outline"
              iconColor={palette.textSecondary}
              iconBg={palette.surfaceMuted}
              title="Documents"
              subtitle={docsStatus}
              showDivider
              showChevron
              onPress={() => router.push('/tools/documents')}
            />
            <ListRow
              icon="wifi-outline"
              iconColor={palette.accent}
              iconBg={palette.accentSoft}
              title="Network Activity"
              subtitle="Connection type, IP, latency & speed test"
              showDivider
              showChevron
              onPress={() => router.push('/tools/network')}
            />
          </Card>
        </View>
      </ScrollView>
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
  listCard: {
    paddingVertical: Spacing.xs,
    gap: 0,
  },
});
