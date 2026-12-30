import Ionicons from '@expo/vector-icons/Ionicons';
import * as Network from 'expo-network';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { Card } from '@/components/ui/card';
import { ListRow } from '@/components/ui/list-row';
import { PageHeader } from '@/components/ui/page-header';
import { StatTile } from '@/components/ui/stat-tile';
import { useToast } from '@/components/ui/toast';
import { FontFamily, Spacing } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';

type Snapshot = {
  typeLabel: string;
  isConnected: boolean;
  isInternetReachable: boolean | null;
  ipAddress: string;
  airplaneMode: boolean | null;
  checkedAt: string;
};

type SpeedResult = {
  latencyMs: number;
  downloadMbps: number;
  bytesDownloaded: number;
  testedAt: string;
};

function formatNetworkType(type: Network.NetworkStateType | undefined): string {
  switch (type) {
    case Network.NetworkStateType.WIFI:
      return 'Wi-Fi';
    case Network.NetworkStateType.CELLULAR:
      return 'Cellular';
    case Network.NetworkStateType.ETHERNET:
      return 'Ethernet';
    case Network.NetworkStateType.BLUETOOTH:
      return 'Bluetooth';
    case Network.NetworkStateType.VPN:
      return 'VPN';
    case Network.NetworkStateType.NONE:
      return 'Offline';
    default:
      return 'Unknown';
  }
}

export default function NetworkActivityScreen() {
  const palette = usePalette();
  const toast = useToast();

  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [testingSpeed, setTestingSpeed] = useState(false);
  const [speedResult, setSpeedResult] = useState<SpeedResult | null>(null);
  const [speedError, setSpeedError] = useState('');

  const fetchSnapshot = useCallback(async (): Promise<Snapshot> => {
    const [state, ip, airplane] = await Promise.all([
      Network.getNetworkStateAsync(),
      Network.getIpAddressAsync().catch(() => 'Unavailable'),
      Platform.OS === 'android'
        ? Network.isAirplaneModeEnabledAsync().catch(() => null)
        : Promise.resolve(null),
    ]);

    return {
      typeLabel: formatNetworkType(state.type),
      isConnected: Boolean(state.isConnected),
      isInternetReachable:
        typeof state.isInternetReachable === 'boolean' ? state.isInternetReachable : null,
      ipAddress: ip || 'Unavailable',
      airplaneMode: airplane,
      checkedAt: new Date().toLocaleTimeString(),
    };
  }, []);

  const refreshNetwork = useCallback(async () => {
    setLoading(true);
    try {
      const next = await fetchSnapshot();
      setSnapshot(next);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not read network state.');
    } finally {
      setLoading(false);
    }
  }, [fetchSnapshot, toast]);

  useEffect(() => {
    let active = true;
    fetchSnapshot()
      .then((next) => {
        if (!active) return;
        setSnapshot(next);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoading(false);
        toast.error(err instanceof Error ? err.message : 'Could not read network state.');
      });

    const sub = Network.addNetworkStateListener(() => {
      fetchSnapshot()
        .then((next) => {
          if (active) setSnapshot(next);
        })
        .catch(() => {});
    });

    return () => {
      active = false;
      sub.remove();
    };
  }, [fetchSnapshot, toast]);

  async function runSpeedTest() {
    setTestingSpeed(true);
    setSpeedError('');
    try {
      // 1. Measure HTTPS latency (HEAD/small fetch to avoid caching)
      const pingStart = Date.now();
      await fetch(`https://1.1.1.1/cdn-cgi/trace?t=${pingStart}`, {
        cache: 'no-store',
      });
      const latencyMs = Math.max(1, Date.now() - pingStart);

      // 2. Measure download throughput using a 2 MB HTTPS payload
      const bytesTarget = 2_000_000;
      const dlStart = Date.now();
      const response = await fetch(
        `https://speed.cloudflare.com/__down?bytes=${bytesTarget}&t=${dlStart}`,
        { cache: 'no-store' }
      );
      if (!response.ok) {
        throw new Error(`Speed test server returned HTTP ${response.status}`);
      }
      const buffer = await response.arrayBuffer();
      const elapsedSec = Math.max(0.05, (Date.now() - dlStart) / 1000);
      const bytesDownloaded = buffer.byteLength;
      const downloadMbps = (bytesDownloaded * 8) / elapsedSec / 1_000_000;

      setSpeedResult({
        latencyMs,
        downloadMbps,
        bytesDownloaded,
        testedAt: new Date().toLocaleTimeString(),
      });
      toast.success(`Speed test complete: ${downloadMbps.toFixed(1)} Mbps`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Speed test failed.';
      setSpeedError(msg);
      toast.error('Speed test failed');
    } finally {
      setTestingSpeed(false);
    }
  }

  const reachableText =
    snapshot?.isInternetReachable === true
      ? 'Reachable'
      : snapshot?.isInternetReachable === false
        ? 'No internet'
        : 'Checking';

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={refreshNetwork}
            tintColor={palette.accent}
          />
        }>
        <PageHeader
          title="Network Activity"
          subtitle={snapshot ? `Updated ${snapshot.checkedAt}` : 'Checking connection...'}
          onBack={() => router.back()}
        />

        <View style={styles.body}>
          <View style={styles.tileRow}>
            <StatTile
              label="Connection"
              value={snapshot?.typeLabel ?? '—'}
              tone={snapshot?.isConnected ? 'accent' : 'expense'}
              icon={snapshot?.typeLabel === 'Wi-Fi' ? 'wifi-outline' : 'cellular-outline'}
            />
            <StatTile
              label="Internet"
              value={snapshot ? reachableText : '—'}
              tone={
                snapshot?.isInternetReachable === true
                  ? 'income'
                  : snapshot?.isInternetReachable === false
                    ? 'expense'
                    : 'default'
              }
            />
          </View>

          <Card style={styles.listCard}>
            <ListRow
              icon="swap-vertical-outline"
              title="Status"
              trailingText={snapshot?.isConnected ? 'Connected' : 'Disconnected'}
              trailingTone={snapshot?.isConnected ? 'income' : 'expense'}
            />
            <ListRow
              icon="hardware-chip-outline"
              title="IPv4 Address"
              showDivider
              trailingText={snapshot?.ipAddress ?? '—'}
            />
            {Platform.OS === 'android' ? (
              <ListRow
                icon="airplane-outline"
                title="Airplane Mode"
                showDivider
                trailingText={
                  snapshot?.airplaneMode === null
                    ? 'Unavailable'
                    : snapshot?.airplaneMode
                      ? 'On'
                      : 'Off'
                }
                trailingTone={snapshot?.airplaneMode ? 'warning' : 'default'}
              />
            ) : null}
          </Card>

          <Card style={styles.speedCard}>
            <View style={styles.speedHead}>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>
                Live Speed Test
              </Text>
              {speedResult ? (
                <Text style={[styles.meta, { color: palette.textSecondary }]}>
                  {speedResult.testedAt}
                </Text>
              ) : null}
            </View>

            <View style={styles.tileRow}>
              <StatTile
                label="Latency"
                value={speedResult ? `${speedResult.latencyMs} ms` : '—'}
                style={styles.innerTile}
              />
              <StatTile
                label="Download"
                value={speedResult ? `${speedResult.downloadMbps.toFixed(1)} Mbps` : '—'}
                hint={
                  speedResult
                    ? `${(speedResult.bytesDownloaded / 1_000_000).toFixed(1)} MB sample`
                    : undefined
                }
                style={styles.innerTile}
              />
            </View>

            {speedError ? (
              <Text style={[styles.errorText, { color: palette.expense }]}>{speedError}</Text>
            ) : null}

            <AppButton
              title={testingSpeed ? 'Testing...' : 'Start speed test'}
              onPress={runSpeedTest}
              loading={testingSpeed}
              disabled={!snapshot?.isConnected}
            />
          </Card>

          <Card style={styles.noteCard}>
            <View style={styles.noteRow}>
              <Ionicons name="information-circle-outline" size={20} color={palette.textSecondary} />
              <Text style={[styles.noteText, { color: palette.textSecondary }]}>
                Wi-Fi band (2.4 GHz / 5 GHz), SSID name, link speed, and signal strength (dBm)
                are restricted inside Expo Go and require a native development build with Android
                location permission.
              </Text>
            </View>
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingBottom: 32 },
  body: {
    paddingHorizontal: Spacing.screenPadding,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  tileRow: { flexDirection: 'row', gap: Spacing.md },
  innerTile: { borderWidth: 0, backgroundColor: 'transparent', padding: Spacing.xs },
  listCard: { paddingVertical: Spacing.xs, gap: 0 },
  speedCard: { gap: Spacing.md },
  speedHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: { fontSize: 17, fontFamily: FontFamily.bold },
  meta: { fontSize: 12, fontFamily: FontFamily.medium },
  errorText: { fontSize: 13, fontFamily: FontFamily.medium },
  noteCard: { padding: Spacing.lg },
  noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  noteText: { flex: 1, fontSize: 13, lineHeight: 19, fontFamily: FontFamily.medium },
});
