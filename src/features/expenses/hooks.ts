import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { endOfMonth, startOfMonth, subMonths } from 'date-fns';

import {
  STARTER_ACCOUNTS,
  STARTER_CATEGORIES,
  type AccountType,
  type CategoryKind,
  type TransactionType,
} from '@/features/expenses/constants';
import { useAuth } from '@/lib/auth';
import { monthBounds } from '@/lib/dates';
import {
  enqueueOfflineOp,
  isDeviceOffline,
  isNetworkError,
  makeClientId,
} from '@/lib/offline-queue';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type AccountBalance = {
  id: string;
  user_id: string;
  name: string;
  type: string;
  opening_balance: number;
  transaction_delta: number;
  current_balance: number;
  created_at: string;
  updated_at: string;
};

export type Category = Database['public']['Tables']['categories']['Row'];
export type Transaction = Database['public']['Tables']['transactions']['Row'];

function useInvalidateFinance() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['accounts'] });
    queryClient.invalidateQueries({ queryKey: ['categories'] });
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
  };
}

function applyTxDeltaToAccounts(
  accounts: AccountBalance[],
  tx: { type: string; amount: number; account_id: string; to_account_id: string | null },
  sign: 1 | -1
): AccountBalance[] {
  const amt = Number(tx.amount) * sign;
  return accounts.map((acc) => {
    if (tx.type === 'income' && acc.id === tx.account_id) {
      return {
        ...acc,
        transaction_delta: acc.transaction_delta + amt,
        current_balance: acc.current_balance + amt,
      };
    }
    if (tx.type === 'expense' && acc.id === tx.account_id) {
      return {
        ...acc,
        transaction_delta: acc.transaction_delta - amt,
        current_balance: acc.current_balance - amt,
      };
    }
    if (tx.type === 'transfer') {
      if (acc.id === tx.account_id) {
        return {
          ...acc,
          transaction_delta: acc.transaction_delta - amt,
          current_balance: acc.current_balance - amt,
        };
      }
      if (acc.id === tx.to_account_id) {
        return {
          ...acc,
          transaction_delta: acc.transaction_delta + amt,
          current_balance: acc.current_balance + amt,
        };
      }
    }
    return acc;
  });
}

export function useAccounts() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['accounts', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<AccountBalance[]> => {
      const { data, error } = await supabase
        .from('account_balances')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) throw error;
      return (data ?? []).map((row) => ({
        id: row.id ?? '',
        user_id: row.user_id ?? '',
        name: row.name ?? '',
        type: row.type ?? 'cash',
        opening_balance: Number(row.opening_balance ?? 0),
        transaction_delta: Number(row.transaction_delta ?? 0),
        current_balance: Number(row.current_balance ?? 0),
        created_at: row.created_at ?? '',
        updated_at: row.updated_at ?? '',
      }));
    },
  });
}

export function useSaveAccount() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const invalidate = useInvalidateFinance();

  return useMutation({
    mutationFn: async (input: {
      id?: string;
      name: string;
      type: AccountType;
      opening_balance: number;
    }): Promise<{ offline: boolean }> => {
      if (!user?.id) throw new Error('Please sign in first.');
      const now = new Date().toISOString();
      const rowId = input.id ?? makeClientId();
      const payload = {
        name: input.name.trim(),
        type: input.type,
        opening_balance: input.opening_balance,
      };

      const applyOptimistic = () => {
        queryClient.setQueryData<AccountBalance[]>(['accounts', user.id], (prev = []) => {
          if (input.id) {
            return prev.map((a) => {
              if (a.id !== input.id) return a;
              const diff = payload.opening_balance - a.opening_balance;
              return {
                ...a,
                ...payload,
                current_balance: a.current_balance + diff,
                updated_at: now,
              };
            });
          }
          return [
            ...prev,
            {
              id: rowId,
              user_id: user.id,
              ...payload,
              transaction_delta: 0,
              current_balance: payload.opening_balance,
              created_at: now,
              updated_at: now,
            },
          ];
        });
      };

      const queueIt = async () => {
        await enqueueOfflineOp({
          userId: user.id,
          table: 'accounts',
          action: input.id ? 'update' : 'insert',
          rowId,
          payload,
        });
        applyOptimistic();
      };

      if (await isDeviceOffline()) {
        await queueIt();
        return { offline: true };
      }

      try {
        if (input.id) {
          const { error } = await supabase.from('accounts').update(payload).eq('id', input.id);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('accounts')
            .insert({ ...payload, id: rowId, user_id: user.id });
          if (error) throw error;
        }
        return { offline: false };
      } catch (err) {
        if (isNetworkError(err)) {
          await queueIt();
          return { offline: true };
        }
        throw err;
      }
    },
    onSuccess: (res) => {
      if (!res.offline) invalidate();
    },
  });
}

export function useDeleteAccount() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const invalidate = useInvalidateFinance();

  return useMutation({
    mutationFn: async (id: string): Promise<{ offline: boolean }> => {
      if (!user?.id) throw new Error('Please sign in first.');

      const queueIt = async () => {
        await enqueueOfflineOp({
          userId: user.id,
          table: 'accounts',
          action: 'delete',
          rowId: id,
        });
        queryClient.setQueryData<AccountBalance[]>(['accounts', user.id], (prev = []) =>
          prev.filter((a) => a.id !== id)
        );
      };

      if (await isDeviceOffline()) {
        await queueIt();
        return { offline: true };
      }

      try {
        const { error } = await supabase.from('accounts').delete().eq('id', id);
        if (error) throw error;
        return { offline: false };
      } catch (err) {
        if (isNetworkError(err)) {
          await queueIt();
          return { offline: true };
        }
        throw err;
      }
    },
    onSuccess: (res) => {
      if (!res.offline) invalidate();
    },
  });
}

export function useCategories() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['categories', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('kind', { ascending: true })
        .order('name', { ascending: true });

      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useSaveCategory() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const invalidate = useInvalidateFinance();

  return useMutation({
    mutationFn: async (input: {
      id?: string;
      name: string;
      kind: CategoryKind;
      icon: string;
      color: string;
      monthly_budget: number | null;
    }): Promise<{ offline: boolean }> => {
      if (!user?.id) throw new Error('Please sign in first.');
      const now = new Date().toISOString();
      const rowId = input.id ?? makeClientId();
      const payload = {
        name: input.name.trim(),
        kind: input.kind,
        icon: input.icon,
        color: input.color,
        monthly_budget: input.kind === 'expense' ? input.monthly_budget : null,
      };

      const applyOptimistic = () => {
        queryClient.setQueryData<Category[]>(['categories', user.id], (prev = []) => {
          if (input.id) {
            return prev.map((c) => (c.id === input.id ? { ...c, ...payload, updated_at: now } : c));
          }
          const optimistic: Category = {
            id: rowId,
            user_id: user.id,
            ...payload,
            created_at: now,
            updated_at: now,
          };
          return [...prev, optimistic];
        });
      };

      const queueIt = async () => {
        await enqueueOfflineOp({
          userId: user.id,
          table: 'categories',
          action: input.id ? 'update' : 'insert',
          rowId,
          payload,
        });
        applyOptimistic();
      };

      if (await isDeviceOffline()) {
        await queueIt();
        return { offline: true };
      }

      try {
        if (input.id) {
          const { error } = await supabase.from('categories').update(payload).eq('id', input.id);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('categories')
            .insert({ ...payload, id: rowId, user_id: user.id });
          if (error) throw error;
        }
        return { offline: false };
      } catch (err) {
        if (isNetworkError(err)) {
          await queueIt();
          return { offline: true };
        }
        throw err;
      }
    },
    onSuccess: (res) => {
      if (!res.offline) invalidate();
    },
  });
}

export function useDeleteCategory() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const invalidate = useInvalidateFinance();

  return useMutation({
    mutationFn: async (id: string): Promise<{ offline: boolean }> => {
      if (!user?.id) throw new Error('Please sign in first.');

      const queueIt = async () => {
        await enqueueOfflineOp({
          userId: user.id,
          table: 'categories',
          action: 'delete',
          rowId: id,
        });
        queryClient.setQueryData<Category[]>(['categories', user.id], (prev = []) =>
          prev.filter((c) => c.id !== id)
        );
      };

      if (await isDeviceOffline()) {
        await queueIt();
        return { offline: true };
      }

      try {
        const { error } = await supabase.from('categories').delete().eq('id', id);
        if (error) throw error;
        return { offline: false };
      } catch (err) {
        if (isNetworkError(err)) {
          await queueIt();
          return { offline: true };
        }
        throw err;
      }
    },
    onSuccess: (res) => {
      if (!res.offline) invalidate();
    },
  });
}

export function useMonthTransactions(monthDate: Date) {
  const { user } = useAuth();
  const bounds = monthBounds(monthDate);

  return useQuery({
    queryKey: ['transactions', 'month', user?.id, bounds.key],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .gte('happened_at', bounds.start)
        .lte('happened_at', bounds.end)
        .order('happened_at', { ascending: false });

      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useRecentTransactions(limit = 5) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['transactions', 'recent', user?.id, limit],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .order('happened_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useSixMonthTransactions(anchorDate: Date) {
  const { user } = useAuth();
  const start = startOfMonth(subMonths(anchorDate, 5)).toISOString();
  const end = endOfMonth(anchorDate).toISOString();
  const key = monthBounds(anchorDate).key;

  return useQuery({
    queryKey: ['transactions', '6m', user?.id, key],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('transactions')
        .select('id, type, amount, happened_at, category_id')
        .gte('happened_at', start)
        .lte('happened_at', end)
        .order('happened_at', { ascending: true });

      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useSaveTransaction() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const invalidate = useInvalidateFinance();

  return useMutation({
    mutationFn: async (input: {
      id?: string;
      type: TransactionType;
      amount: number;
      account_id: string;
      to_account_id: string | null;
      category_id: string | null;
      note: string;
      happened_at: string;
    }): Promise<{ offline: boolean }> => {
      if (!user?.id) throw new Error('Please sign in first.');
      const now = new Date().toISOString();
      const rowId = input.id ?? makeClientId();
      const payload = {
        type: input.type,
        amount: input.amount,
        account_id: input.account_id,
        to_account_id: input.type === 'transfer' ? input.to_account_id : null,
        category_id: input.type === 'transfer' ? null : input.category_id,
        note: input.note.trim(),
        happened_at: input.happened_at,
      };

      const applyOptimistic = () => {
        const monthKey = monthBounds(new Date(payload.happened_at)).key;
        let previousTx: Transaction | undefined;

        const updateTxList = (prev: Transaction[] = [], isRecent = false): Transaction[] => {
          if (input.id) {
            previousTx = previousTx ?? prev.find((t) => t.id === input.id);
            return prev.map((t) => (t.id === input.id ? { ...t, ...payload, updated_at: now } : t));
          }
          const created: Transaction = {
            id: rowId,
            user_id: user.id,
            ...payload,
            created_at: now,
            updated_at: now,
          };
          const next = [created, ...prev].sort((a, b) =>
            b.happened_at.localeCompare(a.happened_at)
          );
          return isRecent ? next.slice(0, 5) : next;
        };

        queryClient.setQueryData<Transaction[]>(
          ['transactions', 'month', user.id, monthKey],
          (prev) => updateTxList(prev)
        );
        queryClient.setQueryData<Transaction[]>(
          ['transactions', 'recent', user.id, 5],
          (prev) => updateTxList(prev, true)
        );
        queryClient.setQueryData<AccountBalance[]>(['accounts', user.id], (prev = []) => {
          let next = prev;
          if (previousTx) {
            next = applyTxDeltaToAccounts(next, previousTx, -1);
          }
          return applyTxDeltaToAccounts(next, payload, 1);
        });
      };

      const queueIt = async () => {
        await enqueueOfflineOp({
          userId: user.id,
          table: 'transactions',
          action: input.id ? 'update' : 'insert',
          rowId,
          payload,
        });
        applyOptimistic();
      };

      if (await isDeviceOffline()) {
        await queueIt();
        return { offline: true };
      }

      try {
        if (input.id) {
          const { error } = await supabase.from('transactions').update(payload).eq('id', input.id);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('transactions')
            .insert({ ...payload, id: rowId, user_id: user.id });
          if (error) throw error;
        }
        return { offline: false };
      } catch (err) {
        if (isNetworkError(err)) {
          await queueIt();
          return { offline: true };
        }
        throw err;
      }
    },
    onSuccess: (res) => {
      if (!res.offline) invalidate();
    },
  });
}

export function useDeleteTransaction() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const invalidate = useInvalidateFinance();

  return useMutation({
    mutationFn: async (id: string): Promise<{ offline: boolean }> => {
      if (!user?.id) throw new Error('Please sign in first.');

      const queueIt = async () => {
        await enqueueOfflineOp({
          userId: user.id,
          table: 'transactions',
          action: 'delete',
          rowId: id,
        });
        let removed: Transaction | undefined;
        for (const query of queryClient.getQueryCache().findAll({ queryKey: ['transactions'] })) {
          const root = query.queryKey[1];
          if (root !== 'month' && root !== 'recent') continue;
          const prev = query.state.data as Transaction[] | undefined;
          if (!Array.isArray(prev)) continue;
          if (!removed) removed = prev.find((t) => t.id === id);
          queryClient.setQueryData(
            query.queryKey,
            prev.filter((t) => t.id !== id)
          );
        }
        if (removed) {
          const target = removed;
          queryClient.setQueryData<AccountBalance[]>(['accounts', user.id], (prev = []) =>
            applyTxDeltaToAccounts(prev, target, -1)
          );
        }
      };

      if (await isDeviceOffline()) {
        await queueIt();
        return { offline: true };
      }

      try {
        const { error } = await supabase.from('transactions').delete().eq('id', id);
        if (error) throw error;
        return { offline: false };
      } catch (err) {
        if (isNetworkError(err)) {
          await queueIt();
          return { offline: true };
        }
        throw err;
      }
    },
    onSuccess: (res) => {
      if (!res.offline) invalidate();
    },
  });
}

export function useSeedStarterFinance() {
  const { user } = useAuth();
  const invalidate = useInvalidateFinance();

  return useMutation({
    mutationFn: async (target: 'accounts' | 'categories' | 'both') => {
      if (!user?.id) throw new Error('Please sign in first.');

      if (target === 'accounts' || target === 'both') {
        const { error } = await supabase.from('accounts').insert(
          STARTER_ACCOUNTS.map((acc) => ({
            ...acc,
            user_id: user.id,
          }))
        );
        if (error) throw error;
      }

      if (target === 'categories' || target === 'both') {
        const { error } = await supabase.from('categories').insert(
          STARTER_CATEGORIES.map((cat) => ({
            ...cat,
            user_id: user.id,
          }))
        );
        if (error) throw error;
      }
    },
    onSuccess: invalidate,
  });
}
