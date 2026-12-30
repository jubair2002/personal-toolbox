import Ionicons from '@expo/vector-icons/Ionicons';
import { format, isToday, parseISO, startOfDay } from 'date-fns';
import { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterChips } from '@/components/ui/filter-chips';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonListCard } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { FontFamily, Radius, Spacing, TouchTarget } from '@/constants/design';
import { useBills } from '@/features/bills/hooks';
import { useDocuments } from '@/features/documents/hooks';
import { useHabits } from '@/features/habits/hooks';
import { useProfile } from '@/features/profile/use-profile';
import { useTasks, useToggleTask, type Task } from '@/features/tasks/hooks';
import { TaskModal } from '@/features/tasks/task-modal';
import { usePalette } from '@/hooks/use-palette';
import { rescheduleLocalReminders } from '@/lib/notifications';

type TaskFilter = 'today' | 'upcoming' | 'done';

export default function TasksScreen() {
  const palette = usePalette();
  const toast = useToast();
  const { data: profile } = useProfile();
  const { data: tasks = [], isLoading, error, refetch, isRefetching } = useTasks();
  const { data: bills = [] } = useBills();
  const { data: habits = [] } = useHabits();
  const { data: documents = [] } = useDocuments();
  const toggleTask = useToggleTask();

  const [filter, setFilter] = useState<TaskFilter>('today');
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [renderedAt] = useState(() => Date.now());

  const { todayList, upcomingList, doneList } = useMemo(() => {
    const todayStart = startOfDay(new Date(renderedAt)).getTime();
    const today: Task[] = [];
    const upcoming: Task[] = [];
    const done: Task[] = [];

    for (const task of tasks) {
      if (task.done_at) {
        done.push(task);
        continue;
      }
      if (!task.due_at) {
        today.push(task);
        continue;
      }
      const due = parseISO(task.due_at);
      if (isToday(due) || due.getTime() < todayStart) {
        today.push(task);
      } else {
        upcoming.push(task);
      }
    }
    return { todayList: today, upcomingList: upcoming, doneList: done };
  }, [tasks, renderedAt]);

  const visibleTasks =
    filter === 'today' ? todayList : filter === 'upcoming' ? upcomingList : doneList;

  async function handleSyncReminders() {
    try {
      const count = await rescheduleLocalReminders(
        tasks,
        bills,
        profile?.currency ?? 'BDT',
        habits,
        documents
      );
      toast.success(`Synced ${count} reminder${count === 1 ? '' : 's'} on this device.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Check notification permissions.');
    }
  }

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              refetch();
            }}
            tintColor={palette.accent}
          />
        }>
        <PageHeader
          title="Tasks"
          subtitle={`${todayList.length + upcomingList.length} open`}
          right={
            <View style={styles.headerActions}>
              <Pressable
                onPress={handleSyncReminders}
                style={({ pressed }) => [
                  styles.iconBtn,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
                accessibilityLabel="Sync reminders">
                <Ionicons name="notifications-outline" size={18} color={palette.text} />
              </Pressable>
              <Pressable
                onPress={() => {
                  setEditing(null);
                  setModalVisible(true);
                }}
                style={({ pressed }) => [
                  styles.addBtn,
                  { backgroundColor: palette.accent, opacity: pressed ? 0.8 : 1 },
                ]}>
                <Ionicons name="add" size={18} color={palette.onAccent} />
                <Text style={[styles.addBtnText, { color: palette.onAccent }]}>Add</Text>
              </Pressable>
            </View>
          }
        />

        <View style={styles.body}>
          <FilterChips<TaskFilter>
            options={[
              { value: 'today', label: 'Today', count: todayList.length },
              { value: 'upcoming', label: 'Upcoming', count: upcomingList.length },
              { value: 'done', label: 'Done', count: doneList.length },
            ]}
            value={filter}
            onChange={setFilter}
          />

          {isLoading ? (
            <SkeletonListCard rows={4} />
          ) : error ? (
            <Card>
              <EmptyState
                icon="alert-circle-outline"
                title="Could not load tasks"
                subtitle={error instanceof Error ? error.message : 'Please try again.'}
                actionTitle="Retry"
                onAction={() => refetch()}
              />
            </Card>
          ) : visibleTasks.length === 0 ? (
            <Card>
              <EmptyState
                icon="checkbox-outline"
                title={
                  filter === 'done'
                    ? 'No completed tasks'
                    : filter === 'upcoming'
                      ? 'No upcoming tasks'
                      : 'All clear for today'
                }
                subtitle={
                  filter === 'done'
                    ? 'Checked-off tasks appear here.'
                    : 'Add a task with an optional due date and reminder.'
                }
                actionTitle={filter === 'done' ? undefined : 'Add task'}
                onAction={
                  filter === 'done'
                    ? undefined
                    : () => {
                        setEditing(null);
                        setModalVisible(true);
                      }
                }
              />
            </Card>
          ) : (
            <Card style={styles.listCard}>
              {visibleTasks.map((task, idx) => {
                const done = Boolean(task.done_at);
                const dueDate = task.due_at ? parseISO(task.due_at) : null;
                const isOverdue = Boolean(dueDate && !done && dueDate.getTime() < renderedAt);
                const dueLabel = dueDate
                  ? isToday(dueDate)
                    ? `Today, ${format(dueDate, 'h:mm a')}`
                    : format(dueDate, 'd MMM, h:mm a')
                  : 'No due date';
                const priorityLabel =
                  task.priority === 'high'
                    ? 'High'
                    : task.priority === 'medium'
                      ? 'Medium'
                      : 'Low';
                const priorityColor =
                  task.priority === 'high'
                    ? palette.expense
                    : task.priority === 'medium'
                      ? palette.warning
                      : palette.textSecondary;

                return (
                  <View
                    key={task.id}
                    style={[
                      styles.taskRow,
                      idx > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: palette.border,
                      },
                    ]}>
                    <Pressable
                      onPress={() =>
                        toggleTask.mutate(task, {
                          onSuccess: () =>
                            toast.success(done ? 'Task reopened.' : 'Task completed.'),
                          onError: (err) =>
                            toast.error(err instanceof Error ? err.message : 'Update failed.'),
                        })
                      }
                      hitSlop={10}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: done }}
                      accessibilityLabel={`Toggle ${task.title}`}
                      style={[
                        styles.circle,
                        {
                          borderColor: done ? palette.accent : palette.textSecondary,
                          backgroundColor: done ? palette.accent : 'transparent',
                        },
                      ]}>
                      {done ? <Ionicons name="checkmark" size={14} color={palette.onAccent} /> : null}
                    </Pressable>

                    <Pressable
                      style={styles.taskMid}
                      onPress={() => {
                        setEditing(task);
                        setModalVisible(true);
                      }}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.taskTitle,
                          {
                            color: done ? palette.textSecondary : palette.text,
                            textDecorationLine: done ? 'line-through' : 'none',
                          },
                        ]}>
                        {task.title}
                      </Text>

                      <View style={styles.metaRow}>
                        <Text style={[styles.metaText, { color: priorityColor }]}>
                          {priorityLabel}
                        </Text>
                        <Text
                          style={[
                            styles.metaText,
                            { color: isOverdue ? palette.expense : palette.textSecondary },
                          ]}>
                          • {isOverdue ? `Overdue (${dueLabel})` : dueLabel}
                        </Text>
                        {task.repeat_rule !== 'none' ? (
                          <Text style={[styles.metaText, { color: palette.accent }]}>
                            • {task.repeat_rule}
                          </Text>
                        ) : null}
                      </View>
                    </Pressable>

                    <Ionicons name="chevron-forward" size={16} color={palette.textSecondary} />
                  </View>
                );
              })}
            </Card>
          )}
        </View>
      </ScrollView>

      <TaskModal
        visible={modalVisible}
        editing={editing}
        onClose={() => setModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingBottom: 112 },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconBtn: {
    width: TouchTarget.minHeight - 6,
    height: TouchTarget.minHeight - 6,
    borderRadius: Radius.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    minHeight: TouchTarget.minHeight - 6,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.md + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addBtnText: {
    fontSize: 13,
    fontFamily: FontFamily.bold,
  },
  body: {
    paddingHorizontal: Spacing.screenPadding,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  listCard: {
    paddingVertical: Spacing.xs,
    gap: 0,
  },
  taskRow: {
    minHeight: TouchTarget.minHeight + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  circle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  taskMid: {
    flex: 1,
    gap: 3,
  },
  taskTitle: {
    fontSize: 15,
    fontFamily: FontFamily.semibold,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaText: {
    fontSize: 12,
    fontFamily: FontFamily.medium,
  },
});
