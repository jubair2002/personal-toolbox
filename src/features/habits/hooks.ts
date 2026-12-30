import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, subDays } from 'date-fns';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type Habit = Database['public']['Tables']['habits']['Row'];
export type HabitLog = Database['public']['Tables']['habit_logs']['Row'];

export function useHabits() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['habits', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('habits')
        .select('*')
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useHabitLogs(days = 14) {
  const { user } = useAuth();
  const since = format(subDays(new Date(), days), 'yyyy-MM-dd');

  return useQuery({
    queryKey: ['habit_logs', user?.id, since],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('habit_logs')
        .select('*')
        .gte('log_date', since)
        .order('log_date', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useSaveHabit() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      id?: string;
      name: string;
      reminder_time: string | null;
      days_of_week: number[];
    }) => {
      if (!user?.id) throw new Error('Please sign in first.');
      const payload = {
        name: input.name.trim(),
        reminder_time: input.reminder_time?.trim() || null,
        days_of_week: input.days_of_week,
      };
      if (input.id) {
        const { error } = await supabase.from('habits').update(payload).eq('id', input.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('habits').insert({ ...payload, user_id: user.id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habits'] });
    },
  });
}

export function useToggleHabitToday() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { habitId: string; isDoneToday: boolean }) => {
      if (!user?.id) throw new Error('Please sign in first.');
      const today = format(new Date(), 'yyyy-MM-dd');

      if (input.isDoneToday) {
        const { error } = await supabase
          .from('habit_logs')
          .delete()
          .eq('habit_id', input.habitId)
          .eq('log_date', today);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('habit_logs').insert({
          user_id: user.id,
          habit_id: input.habitId,
          log_date: today,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habit_logs'] });
    },
  });
}

export function useDeleteHabit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('habits').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habits'] });
      queryClient.invalidateQueries({ queryKey: ['habit_logs'] });
    },
  });
}
