import Ionicons from '@expo/vector-icons/Ionicons';
import * as Network from 'expo-network';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FontFamily, Spacing } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';
import { useOfflineSyncStatus } from '@/lib/offline-queue';

/**
 * Displays live offline / pending-sync status without unmounting screens
 * or clearing typed form inputs.
 */
export function OfflineBanner() {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const net = Network.useNetworkState();
  const { pendingCount, isSyncing } = useOfflineSyncStatus();

  const isOffline = net.isConnected === false || net.isInternetReachable === false;
  if (!isOffline && !isSyncing && pendingCount === 0) return null;

  const isSyncBanner = !isOffline && (isSyncing || pendingCount > 0);
  const bg = isSyncBanner ? palette.accentSoft : palette.warningSoft;
  const fg = isSyncBanner ? palette.accent : palette.warning;
  const icon: keyof typeof Ionicons.glyphMap = isSyncBanner
    ? 'cloud-upload-outline'
    : 'cloud-offline-outline';

  const message = isOffline
    ? pendingCount > 0
      ? `Offline • ${pendingCount} change${pendingCount === 1 ? '' : 's'} queued (auto-syncs online)`
      : 'Offline mode — changes save locally & sync later'
    : isSyncing
      ? `Syncing ${pendingCount} offline change${pendingCount === 1 ? '' : 's'}...`
      : `${pendingCount} offline change${pendingCount === 1 ? '' : 's'} waiting to sync`;

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        {
          backgroundColor: bg,
          borderBottomColor: palette.border,
          paddingTop: insets.top + 6,
        },
      ]}>
      <Ionicons name={icon} size={16} color={fg} />
      <Text style={[styles.text, { color: fg }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  text: {
    fontSize: 12,
    fontFamily: FontFamily.semibold,
    flexShrink: 1,
  },
});
