import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export type LoanDirection = 'lent' | 'borrowed';

export type LoanBalance = {
  id: string;
  user_id: string;
  person: string;
  direction: LoanDirection;
  amount: number;
  loan_date: string;
  due_date: string | null;
  note: string;
  paid_total: number;
  remaining_amount: number;
  created_at: string;
  updated_at: string;
};

export function useLoans() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['loans', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<LoanBalance[]> => {
      const { data, error } = await supabase
        .from('loan_balances')
        .select('*')
        .order('remaining_amount', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data ?? []).map((row) => ({
        id: row.id ?? '',
        user_id: row.user_id ?? '',
        person: row.person ?? '',
        direction: (row.direction as LoanDirection) ?? 'lent',
        amount: Number(row.amount ?? 0),
        loan_date: row.loan_date ?? '',
        due_date: row.due_date ?? null,
        note: row.note ?? '',
        paid_total: Number(row.paid_total ?? 0),
        remaining_amount: Number(row.remaining_amount ?? 0),
        created_at: row.created_at ?? '',
        updated_at: row.updated_at ?? '',
      }));
    },
  });
}

export function useSaveLoan() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      id?: string;
      person: string;
      direction: LoanDirection;
      amount: number;
      loan_date: string;
      due_date: string | null;
      note: string;
    }) => {
      if (!user?.id) throw new Error('Please sign in first.');
      const payload = {
        person: input.person.trim(),
        direction: input.direction,
        amount: input.amount,
        loan_date: input.loan_date,
        due_date: input.due_date,
        note: input.note.trim(),
      };
      if (input.id) {
        const { error } = await supabase.from('loans').update(payload).eq('id', input.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('loans').insert({ ...payload, user_id: user.id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['loans'] });
    },
  });
}

export function useRecordLoanPayment() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      loanId: string;
      accountId: string | null;
      amount: number;
    }) => {
      if (!user?.id) throw new Error('Please sign in first.');
      const { error } = await supabase.from('loan_payments').insert({
        user_id: user.id,
        loan_id: input.loanId,
        account_id: input.accountId,
        amount: input.amount,
        paid_at: new Date().toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['loans'] });
      queryClient.invalidateQueries({ queryKey: ['loan-payments'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
    },
  });
}

export function useDeleteLoan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('loans').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['loans'] });
      queryClient.invalidateQueries({ queryKey: ['loan-payments'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
    },
  });
}
