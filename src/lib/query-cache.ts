import AsyncStorage from '@react-native-async-storage/async-storage';
import type { QueryClient, QueryKey } from '@tanstack/react-query';

const PERSISTED_ROOTS = new Set([
  'profile',
  'accounts',
  'categories',
  'transactions',
  'tasks',
  'bills',
  'notes',
  'loans',
  'loan-payments',
  'habits',
  'habit-logs',
  'monitors',
  'incidents',
  'documents',
  'links',
]);

type CachedEntry = {
  queryKey: QueryKey;
  data: unknown;
  dataUpdatedAt: number;
};

function cacheKey(userId: string): string {
  return `toolbox_query_cache:${userId}`;
}

export async function hydrateQueryCache(
  client: QueryClient,
  userId: string
): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(cacheKey(userId));
    if (!raw) return;
    const entries = JSON.parse(raw) as CachedEntry[];
    if (!Array.isArray(entries)) return;

    for (const entry of entries) {
      if (!Array.isArray(entry.queryKey) || entry.data === undefined) continue;
      const existing = client.getQueryData(entry.queryKey);
      if (existing === undefined) {
        client.setQueryData(entry.queryKey, entry.data, {
          updatedAt: entry.dataUpdatedAt || Date.now(),
        });
      }
    }
  } catch {
    // Ignore corrupt cache entries gracefully.
  }
}

export async function persistQueryCache(
  client: QueryClient,
  userId: string
): Promise<void> {
  try {
    const entries: CachedEntry[] = [];
    for (const query of client.getQueryCache().getAll()) {
      const root = query.queryKey[0];
      if (typeof root !== 'string' || !PERSISTED_ROOTS.has(root)) continue;
      if (query.state.status !== 'success' || query.state.data === undefined) continue;
      entries.push({
        queryKey: query.queryKey,
        data: query.state.data,
        dataUpdatedAt: query.state.dataUpdatedAt,
      });
    }
    await AsyncStorage.setItem(cacheKey(userId), JSON.stringify(entries));
  } catch {
    // Ignore quota/serialization errors.
  }
}

export async function clearPersistedQueryCache(userId: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(cacheKey(userId));
  } catch {
    // Ignore cleanup errors.
  }
}
