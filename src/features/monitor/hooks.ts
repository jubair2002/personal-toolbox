import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type Monitor = Database['public']['Tables']['monitors']['Row'];
export type Incident = Database['public']['Tables']['incidents']['Row'];

export function useMonitors() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['monitors', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('monitors')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useIncidents(limit = 10) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['incidents', user?.id, limit],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('incidents')
        .select('*')
        .order('started_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useSaveMonitor() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      id?: string;
      name: string;
      url: string;
      active: boolean;
    }) => {
      if (!user?.id) throw new Error('Please sign in first.');
      const trimmedUrl = input.url.trim();
      if (!/^https?:\/\/\S+$/i.test(trimmedUrl)) {
        throw new Error('URL must start with http:// or https://');
      }

      const payload = {
        name: input.name.trim(),
        url: trimmedUrl,
        active: input.active,
      };
      if (input.id) {
        const { error } = await supabase.from('monitors').update(payload).eq('id', input.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('monitors')
          .insert({ ...payload, user_id: user.id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['monitors'] });
    },
  });
}

export function useDeleteMonitor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('monitors').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['monitors'] });
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
    },
  });
}

export function useCheckMonitorsNow() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (monitorId?: string) => {
      const { data, error } = await supabase.functions.invoke<{
        checked: number;
        results: { id: string; name: string; isUp: boolean; statusCode: number | null; responseMs: number }[];
      }>('check-my-site', {
        body: monitorId ? { monitorId } : {},
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['monitors'] });
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
    },
  });
}
