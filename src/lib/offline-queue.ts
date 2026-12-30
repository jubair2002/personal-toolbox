import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Network from 'expo-network';
import { useSyncExternalStore } from 'react';

import { queryClient } from '@/lib/query-client';
import { supabase } from '@/lib/supabase';

export type OfflineTable =
  | 'accounts'
  | 'categories'
  | 'transactions'
  | 'tasks'
  | 'bills'
  | 'notes'
  | 'loans'
  | 'loan_payments'
  | 'habits'
  | 'habit_logs'
  | 'monitors'
  | 'links';

export type OfflineAction = 'insert' | 'update' | 'delete';

export type OfflineOp = {
  id: string;
  userId: string;
  table: OfflineTable;
  action: OfflineAction;
  rowId: string;
  payload?: Record<string, unknown>;
  createdAt: number;
};

type SyncStatus = {
  pendingCount: number;
  isSyncing: boolean;
};

const listeners = new Set<(status: SyncStatus) => void>();
let currentStatus: SyncStatus = { pendingCount: 0, isSyncing: false };
let isFlushing = false;

function queueKey(userId: string): string {
  return `toolbox_offline_queue:${userId}`;
}

function setStatus(next: Partial<SyncStatus>) {
  currentStatus = { ...currentStatus, ...next };
  listeners.forEach((fn) => fn(currentStatus));
}

function subscribe(listener: () => void): () => void {
  const wrapper = () => listener();
  listeners.add(wrapper);
  return () => {
    listeners.delete(wrapper);
  };
}

function getSnapshot(): SyncStatus {
  return currentStatus;
}

export function useOfflineSyncStatus(): SyncStatus {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Pure-JS UUID v4 generator (works reliably across Hermes, Android, iOS, and Web).
 */
export function makeClientId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function isDeviceOffline(): Promise<boolean> {
  try {
    const state = await Network.getNetworkStateAsync();
    return state.isConnected === false || state.isInternetReachable === false;
  } catch {
    return false;
  }
}

export function isNetworkError(err: unknown): boolean {
  if (!err) return false;
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err);
  const lower = msg.toLowerCase();
  return (
    lower.includes('network request failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('fetch failed') ||
    lower.includes('network error') ||
    lower.includes('timed out') ||
    lower.includes('internet connection') ||
    lower.includes('load failed')
  );
}

export async function loadOfflineQueue(userId: string): Promise<OfflineOp[]> {
  try {
    const raw = await AsyncStorage.getItem(queueKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineOp[]) : [];
  } catch {
    return [];
  }
}

async function saveOfflineQueue(userId: string, ops: OfflineOp[]): Promise<void> {
  try {
    if (ops.length === 0) {
      await AsyncStorage.removeItem(queueKey(userId));
    } else {
      await AsyncStorage.setItem(queueKey(userId), JSON.stringify(ops));
    }
  } catch {
    // Best-effort persistence.
  }
  setStatus({ pendingCount: ops.length });
}

export async function refreshOfflineQueueCount(userId: string): Promise<number> {
  const ops = await loadOfflineQueue(userId);
  setStatus({ pendingCount: ops.length });
  return ops.length;
}

export async function enqueueOfflineOp(input: Omit<OfflineOp, 'id' | 'createdAt'>): Promise<void> {
  const ops = await loadOfflineQueue(input.userId);
  const next: OfflineOp = {
    ...input,
    id: makeClientId(),
    createdAt: Date.now(),
  };
  await saveOfflineQueue(input.userId, [...ops, next]);
}

export async function clearOfflineQueue(userId: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(queueKey(userId));
  } catch {
    // Ignore storage cleanup errors.
  }
  setStatus({ pendingCount: 0, isSyncing: false });
}

function queryKeyForTable(table: OfflineTable): string[][] {
  switch (table) {
    case 'accounts':
      return [['accounts']];
    case 'categories':
      return [['categories']];
    case 'transactions':
      return [['transactions'], ['accounts']];
    case 'tasks':
      return [['tasks']];
    case 'bills':
      return [['bills']];
    case 'notes':
      return [['notes']];
    case 'loans':
      return [['loans']];
    case 'loan_payments':
      return [['loans'], ['loan-payments']];
    case 'habits':
      return [['habits']];
    case 'habit_logs':
      return [['habit-logs']];
    case 'monitors':
      return [['monitors']];
    case 'links':
      return [['links']];
  }
}

async function executeOp(op: OfflineOp): Promise<{ error: { code?: string; message?: string } | null }> {
  // Using typed client dynamically for our validated allow-list of user tables.
  const db = supabase as unknown as {
    from: (table: string) => {
      upsert: (
        row: Record<string, unknown>,
        opts?: { onConflict?: string }
      ) => Promise<{ error: { code?: string; message?: string } | null }>;
      update: (row: Record<string, unknown>) => {
        eq: (col: string, val: string) => Promise<{ error: { code?: string; message?: string } | null }>;
      };
      delete: () => {
        eq: (col: string, val: string) => Promise<{ error: { code?: string; message?: string } | null }>;
      };
    };
  };

  if (op.action === 'insert') {
    const payload = { ...(op.payload ?? {}), id: op.rowId, user_id: op.userId };
    const { error } = await db.from(op.table).upsert(payload, { onConflict: 'id' });
    if (error?.code === '23505') return { error: null };
    return { error };
  }

  if (op.action === 'update') {
    return db.from(op.table).update(op.payload ?? {}).eq('id', op.rowId);
  }

  return db.from(op.table).delete().eq('id', op.rowId);
}

/**
 * Replays queued offline operations in FIFO order when back online.
 */
export async function flushOfflineQueue(
  userId: string
): Promise<{ synced: number; failed: number; remaining: number }> {
  if (isFlushing) return { synced: 0, failed: 0, remaining: currentStatus.pendingCount };
  if (await isDeviceOffline()) {
    const existing = await loadOfflineQueue(userId);
    setStatus({ pendingCount: existing.length });
    return { synced: 0, failed: 0, remaining: existing.length };
  }

  const ops = await loadOfflineQueue(userId);
  if (ops.length === 0) {
    setStatus({ pendingCount: 0, isSyncing: false });
    return { synced: 0, failed: 0, remaining: 0 };
  }

  isFlushing = true;
  setStatus({ isSyncing: true, pendingCount: ops.length });

  const remaining: OfflineOp[] = [];
  const touchedTables = new Set<OfflineTable>();
  let synced = 0;
  let failed = 0;
  let stoppedForNetwork = false;

  for (const op of ops) {
    if (stoppedForNetwork) {
      remaining.push(op);
      continue;
    }

    try {
      const { error } = await executeOp(op);
      if (error) {
        if (isNetworkError(error)) {
          stoppedForNetwork = true;
          remaining.push(op);
        } else {
          // Non-network server rejection (e.g., deleted FK or constraint).
          console.warn('Dropped invalid offline op:', op.table, op.action, error.message);
          failed += 1;
        }
      } else {
        synced += 1;
        touchedTables.add(op.table);
      }
    } catch (err) {
      if (isNetworkError(err)) {
        stoppedForNetwork = true;
        remaining.push(op);
      } else {
        failed += 1;
      }
    }
  }

  await saveOfflineQueue(userId, remaining);
  isFlushing = false;
  setStatus({ isSyncing: false, pendingCount: remaining.length });

  for (const table of touchedTables) {
    for (const key of queryKeyForTable(table)) {
      queryClient.invalidateQueries({ queryKey: key });
    }
  }

  return { synced, failed, remaining: remaining.length };
}
