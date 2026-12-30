import Ionicons from '@expo/vector-icons/Ionicons';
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

import { AppButton } from '@/components/ui/app-button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonListCard } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { FontFamily, Radius, Spacing, TouchTarget } from '@/constants/design';
import {
  useCheckMonitorsNow,
  useIncidents,
  useMonitors,
} from '@/features/monitor/hooks';
import { MonitorModal } from '@/features/monitor/monitor-modal';
import { usePalette } from '@/hooks/use-palette';
import { formatShortDate } from '@/lib/dates';

export default function MonitorToolScreen() {
  const palette = usePalette();
  const toast = useToast();
  const { data: monitors = [], isLoading, error, refetch, isRefetching } = useMonitors();
  const { data: incidents = [], refetch: refetchIncidents } = useIncidents(10);
  const checkNow = useCheckMonitorsNow();

  const [monitorModalVisible, setMonitorModalVisible] = useState(false);

  const monitorsById = new Map(monitors.map((m) => [m.id, m]));

  function handleAddMonitor() {
    if (monitors.length >= 10) {
      Alert.alert('Limit reached', 'You can monitor up to 10 websites per account.');
      return;
    }
    setMonitorModalVisible(true);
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
              refetchIncidents();
            }}
            tintColor={palette.accent}
          />
        }>
        <PageHeader
          title="Website Monitor"
          subtitle={`${monitors.length}/10 sites monitored`}
          onBack={() => router.back()}
          right={
            <Pressable
              onPress={handleAddMonitor}
              style={[styles.addBtn, { backgroundColor: palette.accent }]}>
              <Ionicons name="add" size={18} color={palette.onAccent} />
              <Text style={[styles.addBtnText, { color: palette.onAccent }]}>Site</Text>
            </Pressable>
          }
        />

        <View style={styles.body}>
          {isLoading ? (
            <SkeletonListCard rows={3} />
          ) : error ? (
            <Card>
              <EmptyState
                icon="alert-circle-outline"
                title="Could not load monitors"
                subtitle={error instanceof Error ? error.message : 'Please try again.'}
                actionTitle="Retry"
                onAction={() => refetch()}
              />
            </Card>
          ) : monitors.length === 0 ? (
            <Card>
              <EmptyState
                icon="pulse-outline"
                title="No websites monitored"
                subtitle="Add a URL to check uptime every 5 minutes and receive push alerts."
                actionTitle="Add website"
                onAction={handleAddMonitor}
              />
            </Card>
          ) : (
            <Card style={styles.listCard}>
              {monitors.map((site, idx) => {
                const statusColor = !site.active
                  ? palette.textSecondary
                  : site.last_status === 'up'
                    ? palette.income
                    : site.last_status === 'down'
                      ? palette.expense
                      : palette.warning;
                const statusText = !site.active
                  ? 'PAUSED'
                  : site.last_status === 'up'
                    ? 'UP'
                    : site.last_status === 'down'
                      ? 'DOWN'
                      : 'PENDING';

                return (
                  <Pressable
                    key={site.id}
                    onPress={() => router.push(`/tools/monitor/${site.id}`)}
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
                        name={
                          !site.active
                            ? 'pause-circle-outline'
                            : site.last_status === 'up'
                              ? 'checkmark-circle-outline'
                              : site.last_status === 'down'
                                ? 'close-circle-outline'
                                : 'time-outline'
                        }
                        size={20}
                        color={statusColor}
                      />
                    </View>
                    <View style={styles.rowText}>
                      <Text style={[styles.rowTitle, { color: palette.text }]} numberOfLines={1}>
                        {site.name}
                      </Text>
                      <Text
                        style={[styles.rowMeta, { color: palette.textSecondary }]}
                        numberOfLines={1}>
                        {site.url}
                      </Text>
                    </View>
                    <View style={styles.siteRight}>
                      <Text style={[styles.statusLabel, { color: statusColor }]}>
                        {statusText}
                      </Text>
                      <Text style={[styles.siteMs, { color: palette.textSecondary }]}>
                        {site.last_response_ms != null ? `${site.last_response_ms} ms` : '—'}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={palette.textSecondary} />
                  </Pressable>
                );
              })}
            </Card>
          )}

          {monitors.length > 0 ? (
            <AppButton
              title="Check all sites now"
              variant="secondary"
              loading={checkNow.isPending}
              onPress={() =>
                checkNow.mutate(undefined, {
                  onSuccess: (res) => {
                    const upCount = res?.results?.filter((r) => r.isUp).length ?? 0;
                    toast.success(`${upCount}/${res?.checked ?? 0} active sites reachable.`);
                  },
                  onError: (err) =>
                    toast.error(err instanceof Error ? err.message : 'Check failed.'),
                })
              }
            />
          ) : null}

          {incidents.length > 0 ? (
            <Card style={styles.listCard}>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>
                Recent incidents
              </Text>
              {incidents.map((inc, idx) => {
                const site = monitorsById.get(inc.monitor_id);
                const open = !inc.ended_at;
                return (
                  <View
                    key={inc.id}
                    style={[
                      styles.incidentRow,
                      idx > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: palette.border,
                      },
                    ]}>
                    <View style={styles.rowText}>
                      <Text style={[styles.rowTitle, { color: palette.text }]}>
                        {site?.name ?? 'Website'}
                      </Text>
                      <Text style={[styles.rowMeta, { color: palette.textSecondary }]}>
                        {inc.reason} • {formatShortDate(inc.started_at)}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.statusLabel,
                        { color: open ? palette.expense : palette.income },
                      ]}>
                      {open ? 'OPEN' : 'RESOLVED'}
                    </Text>
                  </View>
                );
              })}
            </Card>
          ) : null}
        </View>
      </ScrollView>

      <MonitorModal
        visible={monitorModalVisible}
        editing={null}
        onClose={() => setMonitorModalVisible(false)}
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
  sectionTitle: {
    fontSize: 17,
    fontFamily: FontFamily.bold,
    paddingVertical: Spacing.sm,
  },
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
  siteRight: { alignItems: 'flex-end', gap: 2 },
  statusLabel: { fontSize: 11, fontFamily: FontFamily.bold, letterSpacing: 0.4 },
  siteMs: { fontSize: 12, fontFamily: FontFamily.medium, fontVariant: ['tabular-nums'] },
  incidentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
  },
});
