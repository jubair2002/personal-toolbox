import { useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { SheetModal } from '@/components/ui/sheet-modal';
import { useToast } from '@/components/ui/toast';
import { useDeleteMonitor, useSaveMonitor, type Monitor } from '@/features/monitor/hooks';
import { usePalette } from '@/hooks/use-palette';

type MonitorModalProps = {
  visible: boolean;
  editing: Monitor | null;
  onClose: () => void;
};

export function MonitorModal({ visible, editing, onClose }: MonitorModalProps) {
  return (
    <SheetModal
      visible={visible}
      title={editing ? 'Edit website' : 'Add website'}
      onClose={onClose}>
      {visible ? (
        <MonitorForm key={editing?.id ?? 'new'} editing={editing} onClose={onClose} />
      ) : null}
    </SheetModal>
  );
}

function MonitorForm({ editing, onClose }: { editing: Monitor | null; onClose: () => void }) {
  const palette = usePalette();
  const toast = useToast();
  const saveMonitor = useSaveMonitor();
  const deleteMonitor = useDeleteMonitor();

  const [name, setName] = useState(editing?.name ?? '');
  const [url, setUrl] = useState(editing?.url ?? 'https://');
  const [active, setActive] = useState(editing?.active ?? true);

  async function handleSave() {
    if (!name.trim()) {
      Alert.alert('Name required', 'Enter a short name for this site.');
      return;
    }

    try {
      await saveMonitor.mutateAsync({
        id: editing?.id,
        name,
        url,
        active,
      });
      toast.success(editing ? 'Website updated.' : 'Website added.');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  function handleDelete() {
    if (!editing) return;
    Alert.alert('Delete monitor?', `Stop checking "${editing.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteMonitor.mutateAsync(editing.id);
            toast.success('Monitor deleted.');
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
        label="Site name"
        value={name}
        onChangeText={setName}
        placeholder="My Website"
      />
      <AppInput
        label="URL (http or https)"
        value={url}
        onChangeText={setUrl}
        placeholder="https://example.com"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
      />

      <View
        style={[
          styles.switchRow,
          { backgroundColor: palette.background, borderColor: palette.border },
        ]}>
        <View style={styles.switchText}>
          <Text style={[styles.switchTitle, { color: palette.text }]}>Active checks</Text>
          <Text style={[styles.switchSub, { color: palette.textSecondary }]}>
            Checked every 5 minutes
          </Text>
        </View>
        <Switch
          value={active}
          onValueChange={setActive}
          trackColor={{ false: palette.surfaceMuted, true: palette.accent }}
        />
      </View>

      <AppButton
        title={editing ? 'Save changes' : 'Add website'}
        onPress={handleSave}
        loading={saveMonitor.isPending}
      />

      {editing ? (
        <AppButton
          title="Delete website"
          variant="danger"
          onPress={handleDelete}
          loading={deleteMonitor.isPending}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  switchText: { gap: 2 },
  switchTitle: { fontSize: 14, fontWeight: '600' },
  switchSub: { fontSize: 12 },
});
