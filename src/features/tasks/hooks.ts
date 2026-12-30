import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, addMonths, addWeeks } from 'date-fns';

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

export type Task = Database['public']['Tables']['tasks']['Row'];
export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskRepeat = 'none' | 'daily' | 'weekly' | 'monthly';

export function useTasks() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['tasks', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .order('done_at', { ascending: true, nullsFirst: true })
        .order('due_at', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data ?? [];
    },
  });
}

async function syncReminders(userId: string) {
  const [{ data: tasks }, { data: bills }, { data: profile }] = await Promise.all([
    supabase.from('tasks').select('*').is('done_at', null),
    supabase.from('bills').select('*').eq('status', 'active'),
    supabase.from('profiles').select('currency').eq('id', userId).maybeSingle(),
  ]);
  await rescheduleLocalReminders(tasks ?? [], bills ?? [], profile?.currency ?? 'BDT');
}

export function useSaveTask() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      id?: string;
      title: string;
      due_at: string | null;
      repeat_rule: TaskRepeat;
      priority: TaskPriority;
    }): Promise<{ offline: boolean }> => {
      if (!user?.id) throw new Error('Please sign in first.');
      const now = new Date().toISOString();
      const rowId = input.id ?? makeClientId();
      const payload = {
        title: input.title.trim(),
        due_at: input.due_at,
        repeat_rule: input.repeat_rule,
        priority: input.priority,
      };

      const applyOptimistic = () => {
        queryClient.setQueryData<Task[]>(['tasks', user.id], (prev = []) => {
          if (input.id) {
            return prev.map((t) => (t.id === input.id ? { ...t, ...payload, updated_at: now } : t));
          }
          const optimistic: Task = {
            id: rowId,
            user_id: user.id,
            title: payload.title,
            due_at: payload.due_at,
            repeat_rule: payload.repeat_rule,
            priority: payload.priority,
            done_at: null,
            created_at: now,
            updated_at: now,
          };
          return [optimistic, ...prev];
        });
      };

      const queueIt = async () => {
        await enqueueOfflineOp({
          userId: user.id,
          table: 'tasks',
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
          const { error } = await supabase.from('tasks').update(payload).eq('id', input.id);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('tasks')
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
        queryClient.invalidateQueries({ queryKey: ['tasks'] });
      }
    },
  });
}

export function useToggleTask() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (task: Task): Promise<{ offline: boolean }> => {
      if (!user?.id) throw new Error('Please sign in first.');
      const markingDone = !task.done_at;
      const doneAt = markingDone ? new Date().toISOString() : null;
      const shouldSpawn = markingDone && task.repeat_rule !== 'none' && Boolean(task.due_at);
      const nextDue =
        shouldSpawn && task.due_at
          ? (task.repeat_rule === 'daily'
              ? addDays(new Date(task.due_at), 1)
              : task.repeat_rule === 'weekly'
                ? addWeeks(new Date(task.due_at), 1)
                : addMonths(new Date(task.due_at), 1)
            ).toISOString()
          : null;
      const nextId = makeClientId();

      const applyOptimistic = () => {
        const now = new Date().toISOString();
        queryClient.setQueryData<Task[]>(['tasks', user.id], (prev = []) => {
          const updated = prev.map((t) =>
            t.id === task.id ? { ...t, done_at: doneAt, updated_at: now } : t
          );
          if (shouldSpawn && nextDue) {
            const spawned: Task = {
              id: nextId,
              user_id: user.id,
              title: task.title,
              due_at: nextDue,
              repeat_rule: task.repeat_rule,
              priority: task.priority,
              done_at: null,
              created_at: now,
              updated_at: now,
            };
            return [spawned, ...updated];
          }
          return updated;
        });
      };

      const queueIt = async () => {
        await enqueueOfflineOp({
          userId: user.id,
          table: 'tasks',
          action: 'update',
          rowId: task.id,
          payload: { done_at: doneAt },
        });
        if (shouldSpawn && nextDue) {
          await enqueueOfflineOp({
            userId: user.id,
            table: 'tasks',
            action: 'insert',
            rowId: nextId,
            payload: {
              title: task.title,
              due_at: nextDue,
              repeat_rule: task.repeat_rule,
              priority: task.priority,
            },
          });
        }
        applyOptimistic();
      };

      if (await isDeviceOffline()) {
        await queueIt();
        return { offline: true };
      }

      try {
        const { error: doneErr } = await supabase
          .from('tasks')
          .update({ done_at: doneAt })
          .eq('id', task.id);
        if (doneErr) throw doneErr;

        if (shouldSpawn && nextDue) {
          const { error: nextErr } = await supabase.from('tasks').insert({
            id: nextId,
            user_id: user.id,
            title: task.title,
            due_at: nextDue,
            repeat_rule: task.repeat_rule,
            priority: task.priority,
          });
          if (nextErr) throw nextErr;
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
        queryClient.invalidateQueries({ queryKey: ['tasks'] });
      }
    },
  });
}

export function useDeleteTask() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string): Promise<{ offline: boolean }> => {
      if (!user?.id) throw new Error('Please sign in first.');

      const queueIt = async () => {
        await enqueueOfflineOp({
          userId: user.id,
          table: 'tasks',
          action: 'delete',
          rowId: id,
        });
        queryClient.setQueryData<Task[]>(['tasks', user.id], (prev = []) =>
          prev.filter((t) => t.id !== id)
        );
      };

      if (await isDeviceOffline()) {
        await queueIt();
        return { offline: true };
      }

      try {
        const { error } = await supabase.from('tasks').delete().eq('id', id);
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
        queryClient.invalidateQueries({ queryKey: ['tasks'] });
      }
    },
  });
}
