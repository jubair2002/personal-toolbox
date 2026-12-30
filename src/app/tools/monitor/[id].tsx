import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonListCard } from '@/components/ui/skeleton';
import { StatTile } from '@/components/ui/stat-tile';
import { useToast } from '@/components/ui/toast';
import { FontFamily, Spacing } from '@/constants/design';
import {
  useCheckMonitorsNow,
  useIncidents,
  useMonitors,
} from '@/features/monitor/hooks';
import { MonitorModal } from '@/features/monitor/monitor-modal';
import { usePalette } from '@/hooks/use-palette';
import { formatShortDate } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

export default function MonitorDetailScreen() {
  const palette = usePalette();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: monitors = [], isLoading, refetch, isRefetching } = useMonitors();
  const { data: allIncidents = [], refetch: refetchIncidents } = useIncidents(30);
  const checkNow = useCheckMonitorsNow();
  const [editOpen, setEditOpen] = useState(false);

  const site = monitors.find((m) => m.id === id) ?? null;
  const incidents = allIncidents.filter((inc) => inc.monitor_id === id);

  const checksQuery = useQuery({
    queryKey: ['monitor-checks', id],
    enabled: Boolean(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('monitor_checks')
        .select('*')
        .eq('monitor_id', id!)
        .order('checked_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data ?? [];
    },
  });

  const checks = checksQuery.data ?? [];
  const upChecks = checks.filter((c) => c.is_up).length;
  const uptimePct = checks.length > 0 ? Math.round((upChecks / checks.length) * 100) : null;

  const statusTone = !site?.active
    ? 'default'
    : site.last_status === 'up'
      ? 'income'
      : site.last_status === 'down'
        ? 'expense'
        : 'warning';

  const statusLabel = !site?.active
    ? 'Paused'
    : site.last_status === 'up'
      ? 'Online'
      : site.last_status === 'down'
        ? 'Down'
        : 'Pending';

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching || checksQuery.isRefetching}
            onRefresh={() => {
              refetch();
              refetchIncidents();
              checksQuery.refetch();
            }}
            tintColor={palette.accent}
          />
        }>
        <PageHeader
          title={site?.name ?? 'Website'}
          subtitle={site?.url}
          onBack={() => router.back()}
          right={
            site ? (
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
          ) : !site ? (
            <Card>
              <EmptyState
                icon="pulse-outline"
                title="Monitor not found"
                subtitle="It may have been deleted."
                actionTitle="Back to monitors"
                onAction={() => router.back()}
              />
            </Card>
          ) : (
            <>
              <View style={styles.tileRow}>
                <StatTile label="Status" value={statusLabel} tone={statusTone} />
                <StatTile
                  label="Response"
                  value={site.last_response_ms != null ? `${site.last_response_ms} ms` : '—'}
                  hint={uptimePct != null ? `${uptimePct}% recent uptime` : undefined}
                />
              </View>

              <AppButton
                title="Check this site now"
                loading={checkNow.isPending}
                onPress={() =>
                  checkNow.mutate(site.id, {
                    onSuccess: (res) => {
                      checksQuery.refetch();
                      const first = res?.results?.[0];
                      toast.success(
                        first?.isUp
                          ? `Online (${first.responseMs} ms)`
                          : `Unreachable (${first?.statusCode ?? 'error'})`
                      );
                    },
                    onError: (err) =>
                      toast.error(err instanceof Error ? err.message : 'Check failed.'),
                  })
                }
              />

              <Card style={styles.listCard}>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  Recent checks
                </Text>
                {checksQuery.isLoading ? (
                  <SkeletonListCard rows={3} />
                ) : checks.length === 0 ? (
                  <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
                    No checks recorded yet. Tap &quot;Check this site now&quot;.
                  </Text>
                ) : (
                  checks.map((c, idx) => (
                    <View
                      key={c.id}
                      style={[
                        styles.row,
                        idx > 0 && {
                          borderTopWidth: StyleSheet.hairlineWidth,
                          borderTopColor: palette.border,
                        },
                      ]}>
                      <View style={styles.rowText}>
                        <Text
                          style={[
                            styles.rowTitle,
                            { color: c.is_up ? palette.income : palette.expense },
                          ]}>
                          {c.is_up ? 'UP' : 'DOWN'}
                          {c.status_code ? ` (${c.status_code})` : ''}
                        </Text>
                        <Text style={[styles.rowSub, { color: palette.textSecondary }]}>
                          {formatShortDate(c.checked_at)}
                        </Text>
                      </View>
                      <Text style={[styles.msText, { color: palette.text }]}>
                        {c.response_ms != null ? `${c.response_ms} ms` : '—'}
                      </Text>
                    </View>
                  ))
                )}
              </Card>

              <Card style={styles.listCard}>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  Incident history
                </Text>
                {incidents.length === 0 ? (
                  <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
                    No incidents recorded for this website.
                  </Text>
                ) : (
                  incidents.map((inc, idx) => {
                    const open = !inc.ended_at;
                    return (
                      <View
                        key={inc.id}
                        style={[
                          styles.row,
                          idx > 0 && {
                            borderTopWidth: StyleSheet.hairlineWidth,
                            borderTopColor: palette.border,
                          },
                        ]}>
                        <View style={styles.rowText}>
                          <Text style={[styles.rowTitle, { color: palette.text }]}>
                            {inc.reason}
                          </Text>
                          <Text style={[styles.rowSub, { color: palette.textSecondary }]}>
                            Started {formatShortDate(inc.started_at)}
                            {inc.ended_at ? ` • Resolved ${formatShortDate(inc.ended_at)}` : ''}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.badgeText,
                            { color: open ? palette.expense : palette.income },
                          ]}>
                          {open ? 'OPEN' : 'RESOLVED'}
                        </Text>
                      </View>
                    );
                  })
                )}
              </Card>
            </>
          )}
        </View>
      </ScrollView>

      <MonitorModal
        visible={editOpen}
        editing={site}
        onClose={() => setEditOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingBottom: 32 },
  editBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
  },
  body: {
    paddingHorizontal: Spacing.screenPadding,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  tileRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  listCard: {
    paddingVertical: Spacing.sm,
    gap: 0,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: FontFamily.bold,
    paddingVertical: Spacing.sm,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: FontFamily.medium,
    paddingVertical: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 14, fontFamily: FontFamily.semibold },
  rowSub: { fontSize: 12, fontFamily: FontFamily.medium },
  msText: { fontSize: 14, fontFamily: FontFamily.bold, fontVariant: ['tabular-nums'] },
  badgeText: { fontSize: 11, fontFamily: FontFamily.bold, letterSpacing: 0.4 },
});
