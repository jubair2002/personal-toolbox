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

export type SavedLink = Database['public']['Tables']['links']['Row'];

export function useLinks() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['links', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('links')
        .select('*')
        .order('is_favorite', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useSaveLink() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      id?: string;
      url: string;
      title: string;
      description: string;
      tags: string[];
      is_favorite: boolean;
      is_read?: boolean;
    }): Promise<{ offline: boolean }> => {
      if (!user?.id) throw new Error('Please sign in first.');
      const now = new Date().toISOString();
      const rowId = input.id ?? makeClientId();
      const payload = {
        url: input.url.trim(),
        title: input.title.trim(),
        description: input.description.trim(),
        tags: input.tags,
        is_favorite: input.is_favorite,
        ...(typeof input.is_read === 'boolean' ? { is_read: input.is_read } : {}),
      };

      const applyOptimistic = () => {
        queryClient.setQueryData<SavedLink[]>(['links', user.id], (prev = []) => {
          if (input.id) {
            return prev.map((l) => (l.id === input.id ? { ...l, ...payload, updated_at: now } : l));
          }
          const created: SavedLink = {
            id: rowId,
            user_id: user.id,
            url: payload.url,
            title: payload.title,
            description: payload.description,
            tags: payload.tags,
            is_favorite: payload.is_favorite,
            is_read: payload.is_read ?? false,
            created_at: now,
            updated_at: now,
          };
          return [created, ...prev];
        });
      };

      const queueIt = async () => {
        await enqueueOfflineOp({
          userId: user.id,
          table: 'links',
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
          const { error } = await supabase.from('links').update(payload).eq('id', input.id);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('links')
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
        queryClient.invalidateQueries({ queryKey: ['links'] });
      }
    },
  });
}

export function useUpdateLinkFlags() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      id: string;
      is_favorite?: boolean;
      is_read?: boolean;
    }): Promise<{ offline: boolean }> => {
      if (!user?.id) throw new Error('Please sign in first.');
      const payload: { is_favorite?: boolean; is_read?: boolean } = {};
      if (typeof input.is_favorite === 'boolean') payload.is_favorite = input.is_favorite;
      if (typeof input.is_read === 'boolean') payload.is_read = input.is_read;
      const now = new Date().toISOString();

      const applyOptimistic = () => {
        queryClient.setQueryData<SavedLink[]>(['links', user.id], (prev = []) =>
          prev.map((l) => (l.id === input.id ? { ...l, ...payload, updated_at: now } : l))
        );
      };

      const queueIt = async () => {
        await enqueueOfflineOp({
          userId: user.id,
          table: 'links',
          action: 'update',
          rowId: input.id,
          payload,
        });
        applyOptimistic();
      };

      if (await isDeviceOffline()) {
        await queueIt();
        return { offline: true };
      }

      try {
        const { error } = await supabase.from('links').update(payload).eq('id', input.id);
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
        queryClient.invalidateQueries({ queryKey: ['links'] });
      }
    },
  });
}

export function useDeleteLink() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string): Promise<{ offline: boolean }> => {
      if (!user?.id) throw new Error('Please sign in first.');

      const queueIt = async () => {
        await enqueueOfflineOp({
          userId: user.id,
          table: 'links',
          action: 'delete',
          rowId: id,
        });
        queryClient.setQueryData<SavedLink[]>(['links', user.id], (prev = []) =>
          prev.filter((l) => l.id !== id)
        );
      };

      if (await isDeviceOffline()) {
        await queueIt();
        return { offline: true };
      }

      try {
        const { error } = await supabase.from('links').delete().eq('id', id);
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
        queryClient.invalidateQueries({ queryKey: ['links'] });
      }
    },
  });
}
