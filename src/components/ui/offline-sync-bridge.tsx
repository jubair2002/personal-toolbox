import * as Network from 'expo-network';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/lib/auth';
import { flushOfflineQueue, refreshOfflineQueueCount } from '@/lib/offline-queue';
import { hydrateQueryCache, persistQueryCache } from '@/lib/query-cache';
import { queryClient } from '@/lib/query-client';

/**
 * Hydrates the per-user query cache from AsyncStorage on launch, persists
 * fresh query snapshots (debounced), and replays queued offline mutations
 * whenever connectivity returns or the app comes back to the foreground.
 */
export function OfflineSyncBridge() {
  const { user } = useAuth();
  const toast = useToast();
  const userId = user?.id;
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!userId) return;

    let active = true;

    const tryFlush = () => {
      flushOfflineQueue(userId)
        .then((res) => {
          if (!active) return;
          if (res.synced > 0) {
            toast.success(
              `Synced ${res.synced} offline change${res.synced === 1 ? '' : 's'}.`
            );
          }
          if (res.failed > 0) {
            toast.warning(
              `${res.failed} offline change${res.failed === 1 ? '' : 's'} could not sync.`
            );
          }
        })
        .catch(() => {});
    };

    // Hydrate cached data and load pending count immediately on launch.
    hydrateQueryCache(queryClient, userId).catch(() => {});
    refreshOfflineQueueCount(userId)
      .then((count) => {
        if (active && count > 0) {
          tryFlush();
        }
      })
      .catch(() => {});

    // Persist cache changes (debounced) so offline restarts always show latest data.
    const unsubscribeCache = queryClient.getQueryCache().subscribe(() => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        persistQueryCache(queryClient, userId).catch(() => {});
      }, 900);
    });

    // Replay queued writes as soon as network comes back.
    const netSub = Network.addNetworkStateListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) {
        tryFlush();
      }
    });

    // Replay queued writes whenever app returns to foreground.
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        tryFlush();
      }
    });

    return () => {
      active = false;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      unsubscribeCache();
      netSub.remove();
      appSub.remove();
    };
  }, [userId, toast]);

  return null;
}
