import { format } from 'date-fns';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { NativeDateField } from '@/components/ui/native-date-field';
import { SheetModal } from '@/components/ui/sheet-modal';
import { useToast } from '@/components/ui/toast';
import { useDeleteHabit, useSaveHabit, type Habit } from '@/features/habits/hooks';
import { usePalette } from '@/hooks/use-palette';

const WEEKDAYS = [
  { value: 0, label: 'S' },
  { value: 1, label: 'M' },
  { value: 2, label: 'T' },
  { value: 3, label: 'W' },
  { value: 4, label: 'T' },
  { value: 5, label: 'F' },
  { value: 6, label: 'S' },
];

type HabitModalProps = {
  visible: boolean;
  editing: Habit | null;
  onClose: () => void;
};

export function HabitModal({ visible, editing, onClose }: HabitModalProps) {
  return (
    <SheetModal
      visible={visible}
      title={editing ? 'Edit habit' : 'New habit'}
      onClose={onClose}>
      {visible ? (
        <HabitForm key={editing?.id ?? 'new'} editing={editing} onClose={onClose} />
      ) : null}
    </SheetModal>
  );
}

function HabitForm({ editing, onClose }: { editing: Habit | null; onClose: () => void }) {
  const palette = usePalette();
  const toast = useToast();
  const saveHabit = useSaveHabit();
  const deleteHabit = useDeleteHabit();

  const [name, setName] = useState(editing?.name ?? '');
  const [reminderDate, setReminderDate] = useState<Date | null>(() => {
    if (!editing?.reminder_time || !/^\d{2}:\d{2}$/.test(editing.reminder_time)) return null;
    const [h, m] = editing.reminder_time.split(':').map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d;
  });
  const [days, setDays] = useState<number[]>(editing?.days_of_week ?? [0, 1, 2, 3, 4, 5, 6]);

  function toggleDay(day: number) {
    setDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  }

  async function handleSave() {
    if (!name.trim()) {
      Alert.alert('Name required', 'Enter a habit name.');
      return;
    }
    if (days.length === 0) {
      Alert.alert('Pick a day', 'Select at least one day of the week.');
      return;
    }

    try {
      await saveHabit.mutateAsync({
        id: editing?.id,
        name,
        reminder_time: reminderDate ? format(reminderDate, 'HH:mm') : null,
        days_of_week: days,
      });
      toast.success(editing ? 'Habit updated.' : 'Habit created.');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  function handleDelete() {
    if (!editing) return;
    Alert.alert('Delete habit?', `Remove "${editing.name}" and its check-in history?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteHabit.mutateAsync(editing.id);
            toast.success('Habit deleted.');
            onClose();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Delete failed.');
          }
        },
      },
    ]);
  }

  return (
    <>
      <AppInput
        label="Habit name"
        value={name}
        onChangeText={setName}
        placeholder="Read 20 pages, Walk 30 min"
      />
      <NativeDateField
        label="Reminder time (optional)"
        mode="time"
        value={reminderDate}
        onChange={setReminderDate}
        clearable
      />

      <View style={styles.section}>
        <Text style={[styles.label, { color: palette.textSecondary }]}>Days of week</Text>
        <View style={styles.daysRow}>
          {WEEKDAYS.map((day) => {
            const active = days.includes(day.value);
            return (
              <Pressable
                key={day.value}
                onPress={() => toggleDay(day.value)}
                style={[
                  styles.dayBtn,
                  {
                    backgroundColor: active ? palette.accent : palette.surfaceMuted,
                    borderColor: active ? palette.accent : palette.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.dayText,
                    { color: active ? '#FFFFFF' : palette.textSecondary },
                  ]}>
                  {day.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <AppButton
        title={editing ? 'Save habit' : 'Create habit'}
        onPress={handleSave}
        loading={saveHabit.isPending}
      />

      {editing ? (
        <AppButton
          title="Delete habit"
          variant="danger"
          onPress={handleDelete}
          loading={deleteHabit.isPending}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  label: { fontSize: 12, fontWeight: '600' },
  daysRow: { flexDirection: 'row', gap: 8 },
  dayBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: { fontSize: 13, fontWeight: '700' },
});
