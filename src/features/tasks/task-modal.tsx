import { addDays, addHours, setHours, setMinutes, setSeconds } from 'date-fns';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { NativeDateField } from '@/components/ui/native-date-field';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SheetModal } from '@/components/ui/sheet-modal';
import { useToast } from '@/components/ui/toast';
import {
  useDeleteTask,
  useSaveTask,
  type Task,
  type TaskPriority,
  type TaskRepeat,
} from '@/features/tasks/hooks';
import { usePalette } from '@/hooks/use-palette';

type TaskModalProps = {
  visible: boolean;
  editing: Task | null;
  onClose: () => void;
};

export function TaskModal({ visible, editing, onClose }: TaskModalProps) {
  return (
    <SheetModal
      visible={visible}
      title={editing ? 'Edit task' : 'New task'}
      onClose={onClose}>
      {visible ? <TaskForm key={editing?.id ?? 'new'} editing={editing} onClose={onClose} /> : null}
    </SheetModal>
  );
}

function TaskForm({ editing, onClose }: { editing: Task | null; onClose: () => void }) {
  const palette = usePalette();
  const toast = useToast();
  const saveTask = useSaveTask();
  const deleteTask = useDeleteTask();

  const [title, setTitle] = useState(editing?.title ?? '');
  const [priority, setPriority] = useState<TaskPriority>(
    (editing?.priority as TaskPriority) ?? 'medium'
  );
  const [repeat, setRepeat] = useState<TaskRepeat>(
    (editing?.repeat_rule as TaskRepeat) ?? 'none'
  );
  const [dueDate, setDueDate] = useState<Date | null>(
    editing?.due_at ? new Date(editing.due_at) : null
  );

  function applyQuickPreset(date: Date) {
    setDueDate(date);
  }

  async function handleSave() {
    if (!title.trim()) {
      Alert.alert('Title required', 'Enter a task title.');
      return;
    }

    try {
      await saveTask.mutateAsync({
        id: editing?.id,
        title,
        priority,
        repeat_rule: repeat,
        due_at: dueDate ? dueDate.toISOString() : null,
      });
      toast.success(editing ? 'Task updated.' : 'Task created.');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  function handleDelete() {
    if (!editing) return;
    Alert.alert('Delete task?', `Remove "${editing.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTask.mutateAsync(editing.id);
            toast.success('Task deleted.');
            onClose();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Delete failed.');
          }
        },
      },
    ]);
  }

  const now = new Date();
  const todayEvening = setSeconds(setMinutes(setHours(now, 18), 0), 0);
  const tomorrowMorning = setSeconds(setMinutes(setHours(addDays(now, 1), 9), 0), 0);

  return (
    <>
      <AppInput
        label="Task title"
        value={title}
        onChangeText={setTitle}
        placeholder="Pay rent, call client"
      />

      <View style={styles.section}>
        <Text style={[styles.label, { color: palette.textSecondary }]}>Priority</Text>
        <SegmentedControl<TaskPriority>
          options={[
            { value: 'low', label: 'Low' },
            { value: 'medium', label: 'Medium' },
            { value: 'high', label: 'High' },
          ]}
          value={priority}
          onChange={setPriority}
        />
      </View>

      <View style={styles.section}>
        <Text style={[styles.label, { color: palette.textSecondary }]}>Repeat</Text>
        <SegmentedControl<TaskRepeat>
          options={[
            { value: 'none', label: 'Once' },
            { value: 'daily', label: 'Daily' },
            { value: 'weekly', label: 'Weekly' },
            { value: 'monthly', label: 'Monthly' },
          ]}
          value={repeat}
          onChange={setRepeat}
        />
      </View>

      <NativeDateField
        label="Reminder date & time (optional)"
        mode="datetime"
        value={dueDate}
        onChange={setDueDate}
        clearable
      />

      <View style={styles.presetRow}>
        {[
          { label: '+1 hour', date: addHours(now, 1) },
          { label: 'Today 6 PM', date: todayEvening },
          { label: 'Tomorrow 9 AM', date: tomorrowMorning },
          { label: '+1 week', date: setSeconds(setMinutes(setHours(addDays(now, 7), 9), 0), 0) },
        ].map((preset) => (
          <Pressable
            key={preset.label}
            onPress={() => applyQuickPreset(preset.date)}
            style={[
              styles.presetChip,
              { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
            ]}>
            <Text style={[styles.presetText, { color: palette.text }]}>{preset.label}</Text>
          </Pressable>
        ))}
      </View>

      <AppButton
        title={editing ? 'Save task' : 'Create task'}
        onPress={handleSave}
        loading={saveTask.isPending}
      />

      {editing ? (
        <AppButton
          title="Delete task"
          variant="danger"
          onPress={handleDelete}
          loading={deleteTask.isPending}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: 7 },
  label: { fontSize: 13, fontWeight: '600' },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  presetText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
