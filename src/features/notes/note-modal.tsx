import { useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { SheetModal } from '@/components/ui/sheet-modal';
import { useToast } from '@/components/ui/toast';
import { useDeleteNote, useSaveNote, type Note } from '@/features/notes/hooks';
import { usePalette } from '@/hooks/use-palette';

type NoteModalProps = {
  visible: boolean;
  editing: Note | null;
  onClose: () => void;
};

export function NoteModal({ visible, editing, onClose }: NoteModalProps) {
  return (
    <SheetModal
      visible={visible}
      title={editing ? 'Edit note' : 'New note'}
      onClose={onClose}>
      {visible ? (
        <NoteForm key={editing?.id ?? 'new'} editing={editing} onClose={onClose} />
      ) : null}
    </SheetModal>
  );
}

function NoteForm({ editing, onClose }: { editing: Note | null; onClose: () => void }) {
  const palette = usePalette();
  const toast = useToast();
  const saveNote = useSaveNote();
  const deleteNote = useDeleteNote();

  const [title, setTitle] = useState(editing?.title ?? '');
  const [body, setBody] = useState(editing?.body ?? '');
  const [tagsText, setTagsText] = useState((editing?.tags ?? []).join(', '));
  const [pinned, setPinned] = useState(editing?.pinned ?? false);

  async function handleSave() {
    if (!title.trim()) {
      Alert.alert('Title required', 'Enter a note title.');
      return;
    }

    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      await saveNote.mutateAsync({ id: editing?.id, title, body, tags, pinned });
      toast.success(editing ? 'Note updated.' : 'Note created.');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  function handleDelete() {
    if (!editing) return;
    Alert.alert('Delete note?', `Remove "${editing.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteNote.mutateAsync(editing.id);
            toast.success('Note deleted.');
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
      <AppInput label="Title" value={title} onChangeText={setTitle} placeholder="Note title" />
      <AppInput
        label="Body"
        value={body}
        onChangeText={setBody}
        placeholder="Write your note..."
        multiline
        numberOfLines={4}
        style={styles.multiline}
        textAlignVertical="top"
      />
      <AppInput
        label="Tags (comma separated)"
        value={tagsText}
        onChangeText={setTagsText}
        placeholder="work, ideas"
        autoCapitalize="none"
      />

      <View
        style={[
          styles.switchRow,
          { backgroundColor: palette.background, borderColor: palette.border },
        ]}>
        <Text style={[styles.switchLabel, { color: palette.text }]}>Pin to top</Text>
        <Switch
          value={pinned}
          onValueChange={setPinned}
          trackColor={{ false: palette.surfaceMuted, true: palette.accent }}
        />
      </View>

      <AppButton
        title={editing ? 'Save note' : 'Create note'}
        onPress={handleSave}
        loading={saveNote.isPending}
      />

      {editing ? (
        <AppButton
          title="Delete note"
          variant="danger"
          onPress={handleDelete}
          loading={deleteNote.isPending}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  multiline: {
    height: 110,
    paddingTop: 12,
    paddingBottom: 12,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  switchLabel: { fontSize: 14, fontWeight: '600' },
});
