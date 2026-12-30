import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { rescheduleLocalReminders } from '@/lib/notifications';
import {
  enqueueOfflineOp,
  isDeviceOffline,
  isNetworkError,
  makeClientId,
} from '@/lib/offline-queue';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type Bill = Database['public']['Tables']['bills']['Row'];
export type BillRepeat = 'none' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
export type BillKind = 'bill' | 'subscription';
export type BillStatus = 'active' | 'paused' | 'cancelled';

export function cycleLabel(rule: string): string {
  switch (rule) {
    case 'weekly':
      return 'Weekly';
    case 'monthly':
      return 'Monthly';
    case 'quarterly':
      return 'Quarterly';
    case 'yearly':
      return 'Yearly';
    default:
      return 'Once';
  }
}

export function monthlyEquivalent(bill: Pick<Bill, 'amount' | 'repeat_rule' | 'status'>): number {
  if (bill.status !== 'active') return 0;
  const amt = Number(bill.amount);
  if (!Number.isFinite(amt) || amt <= 0) return 0;
  switch (bill.repeat_rule) {
    case 'weekly':
      return (amt * 52) / 12;
    case 'monthly':
      return amt;
    case 'quarterly':
      return amt / 3;
    case 'yearly':
      return amt / 12;
    default:
      return 0;
  }
}

export function yearlyEquivalent(bill: Pick<Bill, 'amount' | 'repeat_rule' | 'status'>): number {
  if (bill.status !== 'active') return 0;
  const amt = Number(bill.amount);
  if (!Number.isFinite(amt) || amt <= 0) return 0;
  switch (bill.repeat_rule) {
    case 'weekly':
      return amt * 52;
    case 'monthly':
      return amt * 12;
    case 'quarterly':
      return amt * 4;
    case 'yearly':
      return amt;
    default:
      return 0;
  }
}

export function subscriptionTotals(bills: Bill[]): {
  monthly: number;
  yearly: number;
  activeCount: number;
} {
  let monthly = 0;
  let yearly = 0;
  let activeCount = 0;
  for (const item of bills) {
    if (item.kind !== 'subscription' || item.status !== 'active') continue;
    activeCount += 1;
    monthly += monthlyEquivalent(item);
    yearly += yearlyEquivalent(item);
  }
  return {
    monthly: Math.round(monthly * 100) / 100,
    yearly: Math.round(yearly * 100) / 100,
    activeCount,
  };
}

export function useBills() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['bills', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('bills')
        .select('*')
        .order('next_due_date', { ascending: true });

      if (error) throw error;
      return data ?? [];
    },
  });
}

async function syncReminders(userId: string) {
  const [
    { data: tasks },
    { data: bills },
    { data: profile },
    { data: habits },
    { data: documents },
  ] = await Promise.all([
    supabase.from('tasks').select('*').is('done_at', null),
    supabase.from('bills').select('*').eq('status', 'active'),
    supabase.from('profiles').select('currency').eq('id', userId).maybeSingle(),
    supabase.from('habits').select('*'),
    supabase.from('documents').select('*'),
  ]);
  await rescheduleLocalReminders(
    tasks ?? [],
    bills ?? [],
    profile?.currency ?? 'BDT',
    habits ?? [],
    documents ?? []
  );
}

export type SaveBillInput = {
  id?: string;
  kind?: BillKind;
  name: string;
  amount: number;
  next_due_date: string;
  repeat_rule: BillRepeat;
  remind_days_before: number;
  category?: string;
  foreign_amount?: number | null;
  foreign_currency?: string | null;
  website_url?: string;
  status?: BillStatus;
  cancel_note?: string;
};

export function useSaveBill() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: SaveBillInput): Promise<{ offline: boolean }> => {
      if (!user?.id) throw new Error('Please sign in first.');
      const now = new Date().toISOString();
      const rowId = input.id ?? makeClientId();
      const payload = {
        kind: input.kind ?? 'bill',
        name: input.name.trim(),
        amount: input.amount,
        next_due_date: input.next_due_date,
        repeat_rule: input.repeat_rule,
        remind_days_before: input.remind_days_before,
        category: (input.category ?? '').trim(),
        foreign_amount: input.foreign_amount ?? null,
        foreign_currency: input.foreign_currency?.trim().toUpperCase() || null,
        website_url: (input.website_url ?? '').trim(),
        status: input.status ?? 'active',
        cancel_note: (input.cancel_note ?? '').trim(),
      };

      const applyOptimistic = () => {
        queryClient.setQueryData<Bill[]>(['bills', user.id], (prev = []) => {
          if (input.id) {
            return prev
              .map((b) => (b.id === input.id ? { ...b, ...payload, updated_at: now } : b))
              .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date));
          }
          const optimistic: Bill = {
            id: rowId,
            user_id: user.id,
            ...payload,
            last_paid_at: null,
            created_at: now,
            updated_at: now,
          };
          return [...prev, optimistic].sort((a, b) =>
            a.next_due_date.localeCompare(b.next_due_date)
          );
        });
      };

      const queueIt = async () => {
        await enqueueOfflineOp({
          userId: user.id,
          table: 'bills',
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
          const { error } = await supabase.from('bills').update(payload).eq('id', input.id);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('bills')
            .insert({ ...payload, id: rowId, user_id: user.id });
          if (error) throw error;
        }
        await syncReminders(user.id).catch(() => {});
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
      if (!res.offline) {
        queryClient.invalidateQueries({ queryKey: ['bills'] });
      }
    },
  });
}

export function useSetBillStatus() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      id: string;
      status: BillStatus;
    }): Promise<{ offline: boolean }> => {
      if (!user?.id) throw new Error('Please sign in first.');
      const now = new Date().toISOString();

      const applyOptimistic = () => {
        queryClient.setQueryData<Bill[]>(['bills', user.id], (prev = []) =>
          prev.map((b) =>
            b.id === input.id ? { ...b, status: input.status, updated_at: now } : b
          )
        );
      };

      const queueIt = async () => {
        await enqueueOfflineOp({
          userId: user.id,
          table: 'bills',
          action: 'update',
          rowId: input.id,
          payload: { status: input.status },
        });
        applyOptimistic();
      };

      if (await isDeviceOffline()) {
        await queueIt();
        return { offline: true };
      }

      try {
        const { error } = await supabase
          .from('bills')
          .update({ status: input.status })
          .eq('id', input.id);
        if (error) throw error;
        await syncReminders(user.id).catch(() => {});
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
      if (!res.offline) {
        queryClient.invalidateQueries({ queryKey: ['bills'] });
      }
    },
  });
}

export function usePayBill() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      billId: string;
      accountId: string;
      categoryId?: string | null;
      amount?: number;
    }) => {
      if (!user?.id) throw new Error('Please sign in first.');
      const { error } = await supabase.rpc('pay_bill', {
        p_bill_id: input.billId,
        p_account_id: input.accountId,
        p_category_id: input.categoryId ?? undefined,
        p_amount: input.amount,
      });
      if (error) throw error;
      await syncReminders(user.id).catch(() => {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bills'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
  });
}

export function useDeleteBill() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string): Promise<{ offline: boolean }> => {
      if (!user?.id) throw new Error('Please sign in first.');

      const queueIt = async () => {
        await enqueueOfflineOp({
          userId: user.id,
          table: 'bills',
          action: 'delete',
          rowId: id,
        });
        queryClient.setQueryData<Bill[]>(['bills', user.id], (prev = []) =>
          prev.filter((b) => b.id !== id)
        );
      };

      if (await isDeviceOffline()) {
        await queueIt();
        return { offline: true };
      }

      try {
        const { error } = await supabase.from('bills').delete().eq('id', id);
        if (error) throw error;
        await syncReminders(user.id).catch(() => {});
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
      if (!res.offline) {
        queryClient.invalidateQueries({ queryKey: ['bills'] });
      }
    },
  });
}
