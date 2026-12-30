import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import {
  enqueueOfflineOp,
  isDeviceOffline,
  isNetworkError,
  makeClientId,
} from '@/lib/offline-queue';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type Note = Database['public']['Tables']['notes']['Row'];

export function useNotes() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['notes', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notes')
        .select('*')
        .order('pinned', { ascending: false })
        .order('updated_at', { ascending: false });

      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useSaveNote() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      id?: string;
      title: string;
      body: string;
      tags: string[];
      pinned: boolean;
    }): Promise<{ offline: boolean }> => {
      if (!user?.id) throw new Error('Please sign in first.');
      const now = new Date().toISOString();
      const rowId = input.id ?? makeClientId();
      const payload = {
        title: input.title.trim(),
        body: input.body.trim(),
        tags: input.tags,
        pinned: input.pinned,
      };

      const applyOptimistic = () => {
        queryClient.setQueryData<Note[]>(['notes', user.id], (prev = []) => {
          if (input.id) {
            return prev.map((n) => (n.id === input.id ? { ...n, ...payload, updated_at: now } : n));
          }
          const optimistic: Note = {
            id: rowId,
            user_id: user.id,
            title: payload.title,
            body: payload.body,
            tags: payload.tags,
            pinned: payload.pinned,
            created_at: now,
            updated_at: now,
          };
          return [optimistic, ...prev];
        });
      };

      const queueIt = async () => {
        await enqueueOfflineOp({
          userId: user.id,
          table: 'notes',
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
          const { error } = await supabase.from('notes').update(payload).eq('id', input.id);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('notes')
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
      if (!res.offline) {
        queryClient.invalidateQueries({ queryKey: ['notes'] });
      }
    },
  });
}

export function useDeleteNote() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string): Promise<{ offline: boolean }> => {
      if (!user?.id) throw new Error('Please sign in first.');

      const queueIt = async () => {
        await enqueueOfflineOp({
          userId: user.id,
          table: 'notes',
          action: 'delete',
          rowId: id,
        });
        queryClient.setQueryData<Note[]>(['notes', user.id], (prev = []) =>
          prev.filter((n) => n.id !== id)
        );
      };

      if (await isDeviceOffline()) {
        await queueIt();
        return { offline: true };
      }

      try {
        const { error } = await supabase.from('notes').delete().eq('id', id);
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
      if (!res.offline) {
        queryClient.invalidateQueries({ queryKey: ['notes'] });
      }
    },
  });
}
