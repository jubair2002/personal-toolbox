import Ionicons from '@expo/vector-icons/Ionicons';
import { format } from 'date-fns';
import { router } from 'expo-router';
import { useState } from 'react';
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
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonListCard } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { FontFamily, Radius, Spacing, TouchTarget } from '@/constants/design';
import { HabitModal } from '@/features/habits/habit-modal';
import {
  useHabitLogs,
  useHabits,
  useToggleHabitToday,
  type Habit,
} from '@/features/habits/hooks';
import { usePalette } from '@/hooks/use-palette';

export default function HabitsToolScreen() {
  const palette = usePalette();
  const toast = useToast();
  const { data: habits = [], isLoading, error, refetch, isRefetching } = useHabits();
  const { data: habitLogs = [], refetch: refetchLogs } = useHabitLogs(14);
  const toggleHabitToday = useToggleHabitToday();

  const [modalVisible, setModalVisible] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const doneHabitIdsToday = new Set(
    habitLogs.filter((l) => l.log_date === todayKey).map((l) => l.habit_id)
  );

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
              refetchLogs();
            }}
            tintColor={palette.accent}
          />
        }>
        <PageHeader
          title="Habits"
          subtitle={`${doneHabitIdsToday.size}/${habits.length} done today`}
          onBack={() => router.back()}
          right={
            <Pressable
              onPress={() => {
                setEditingHabit(null);
                setModalVisible(true);
              }}
              style={[styles.addBtn, { backgroundColor: palette.accent }]}>
              <Ionicons name="add" size={18} color={palette.onAccent} />
              <Text style={[styles.addBtnText, { color: palette.onAccent }]}>Habit</Text>
            </Pressable>
          }
        />

        <View style={styles.body}>
          {isLoading ? (
            <SkeletonListCard rows={4} />
          ) : error ? (
            <Card>
              <EmptyState
                icon="alert-circle-outline"
                title="Could not load habits"
                subtitle={error instanceof Error ? error.message : 'Please try again.'}
                actionTitle="Retry"
                onAction={() => refetch()}
              />
            </Card>
          ) : habits.length === 0 ? (
            <Card>
              <EmptyState
                icon="repeat-outline"
                title="No habits yet"
                subtitle="Build daily routines and check them off every day."
                actionTitle="Add habit"
                onAction={() => {
                  setEditingHabit(null);
                  setModalVisible(true);
                }}
              />
            </Card>
          ) : (
            <Card style={styles.listCard}>
              {habits.map((habit, idx) => {
                const doneToday = doneHabitIdsToday.has(habit.id);
                const logsCount = habitLogs.filter((l) => l.habit_id === habit.id).length;

                return (
                  <View
                    key={habit.id}
                    style={[
                      styles.row,
                      idx > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: palette.border,
                      },
                    ]}>
                    <Pressable
                      onPress={() =>
                        toggleHabitToday.mutate(
                          { habitId: habit.id, isDoneToday: doneToday },
                          {
                            onError: (err) =>
                              toast.error(err instanceof Error ? err.message : 'Update failed.'),
                          }
                        )
                      }
                      hitSlop={10}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: doneToday }}
                      style={[
                        styles.circle,
                        {
                          borderColor: doneToday ? palette.income : palette.textSecondary,
                          backgroundColor: doneToday ? palette.income : 'transparent',
                        },
                      ]}>
                      {doneToday ? (
                        <Ionicons name="checkmark" size={14} color={palette.onAccent} />
                      ) : null}
                    </Pressable>

                    <Pressable
                      style={styles.mid}
                      onPress={() => {
                        setEditingHabit(habit);
                        setModalVisible(true);
                      }}>
                      <Text style={[styles.title, { color: palette.text }]}>{habit.name}</Text>
                      <Text style={[styles.meta, { color: palette.textSecondary }]}>
                        {logsCount} check-in{logsCount === 1 ? '' : 's'} (14d)
                        {habit.reminder_time ? ` • ${habit.reminder_time}` : ''}
                      </Text>
                    </Pressable>

                    <Ionicons name="chevron-forward" size={16} color={palette.textSecondary} />
                  </View>
                );
              })}
            </Card>
          )}
        </View>
      </ScrollView>

      <HabitModal
        visible={modalVisible}
        editing={editingHabit}
        onClose={() => setModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingBottom: 32 },
  addBtn: {
    minHeight: TouchTarget.minHeight - 6,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.md + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addBtnText: { fontSize: 13, fontFamily: FontFamily.bold },
  body: {
    paddingHorizontal: Spacing.screenPadding,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  listCard: { paddingVertical: Spacing.xs, gap: 0 },
  row: {
    minHeight: TouchTarget.minHeight + 10,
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
  },
  mid: { flex: 1, gap: 2 },
  title: { fontSize: 15, fontFamily: FontFamily.semibold },
  meta: { fontSize: 13, fontFamily: FontFamily.medium },
});
