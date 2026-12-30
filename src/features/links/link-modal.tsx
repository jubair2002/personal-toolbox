import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { SheetModal } from '@/components/ui/sheet-modal';
import { useToast } from '@/components/ui/toast';
import { FontFamily, Radius, Spacing } from '@/constants/design';
import { useDeleteLink, useSaveLink, type SavedLink } from '@/features/links/hooks';
import { usePalette } from '@/hooks/use-palette';
import {
  canonicalUrlKey,
  extractDomain,
  fetchPageTitle,
  normalizeHttpUrl,
} from '@/lib/url';

type LinkModalProps = {
  visible: boolean;
  editing: SavedLink | null;
  existingLinks: SavedLink[];
  onClose: () => void;
};

export function LinkModal({ visible, editing, existingLinks, onClose }: LinkModalProps) {
  return (
    <SheetModal
      visible={visible}
      title={editing ? 'Edit link' : 'Save link'}
      onClose={onClose}>
      {visible ? (
        <LinkForm
          key={editing?.id ?? 'new'}
          editing={editing}
          existingLinks={existingLinks}
          onClose={onClose}
        />
      ) : null}
    </SheetModal>
  );
}

function LinkForm({
  editing,
  existingLinks,
  onClose,
}: {
  editing: SavedLink | null;
  existingLinks: SavedLink[];
  onClose: () => void;
}) {
  const palette = usePalette();
  const toast = useToast();
  const saveLink = useSaveLink();
  const deleteLink = useDeleteLink();

  const [url, setUrl] = useState(editing?.url ?? '');
  const [urlError, setUrlError] = useState('');
  const [title, setTitle] = useState(editing?.title ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [tagsText, setTagsText] = useState((editing?.tags ?? []).join(', '));
  const [isFavorite, setIsFavorite] = useState(editing?.is_favorite ?? false);
  const [fetchingTitle, setFetchingTitle] = useState(false);

  const normalizedPreview = normalizeHttpUrl(url);
  const isDuplicate = Boolean(
    normalizedPreview &&
      existingLinks.some(
        (item) =>
          item.id !== editing?.id &&
          canonicalUrlKey(item.url) === canonicalUrlKey(normalizedPreview)
      )
  );

  async function tryAutoFillTitle(targetUrl: string) {
    setFetchingTitle(true);
    try {
      const fetched = await fetchPageTitle(targetUrl, 4000);
      if (fetched) {
        setTitle((prev) => (prev.trim() ? prev : fetched));
        toast.success('Title fetched from page.');
      }
    } finally {
      setFetchingTitle(false);
    }
  }

  async function handlePaste() {
    try {
      const text = await Clipboard.getStringAsync();
      const trimmed = text.trim();
      if (!trimmed) {
        toast.warning('Clipboard is empty.');
        return;
      }
      setUrl(trimmed);
      setUrlError('');
      const normalized = normalizeHttpUrl(trimmed);
      if (normalized && !title.trim()) {
        await tryAutoFillTitle(normalized);
      }
    } catch {
      toast.error('Could not read clipboard.');
    }
  }

  async function commitSave(finalUrl: string) {
    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const finalTitle = title.trim() || extractDomain(finalUrl);

    try {
      const res = await saveLink.mutateAsync({
        id: editing?.id,
        url: finalUrl,
        title: finalTitle,
        description,
        tags,
        is_favorite: isFavorite,
      });
      toast.success(
        res.offline
          ? 'Link saved offline.'
          : editing
            ? 'Link updated.'
            : 'Link saved.'
      );
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  async function handleSave() {
    setUrlError('');
    const normalized = normalizeHttpUrl(url);
    if (!normalized) {
      setUrlError('Enter a valid http:// or https:// URL.');
      return;
    }

    if (isDuplicate) {
      Alert.alert(
        'Duplicate link',
        'You already saved this URL. Do you want to save another copy?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Save anyway', onPress: () => commitSave(normalized) },
        ]
      );
      return;
    }

    await commitSave(normalized);
  }

  function handleDelete() {
    if (!editing) return;
    Alert.alert('Delete link?', `Remove "${editing.title || editing.url}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const res = await deleteLink.mutateAsync(editing.id);
            toast.success(res.offline ? 'Deleted offline.' : 'Link deleted.');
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
        label="URL"
        value={url}
        onChangeText={(next) => {
          setUrl(next);
          if (urlError) setUrlError('');
        }}
        error={urlError}
        placeholder="https://example.com/article"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
      />

      <View style={styles.helperRow}>
        <Pressable
          onPress={handlePaste}
          style={[
            styles.helperBtn,
            { backgroundColor: palette.accentSoft },
          ]}>
          <Ionicons name="clipboard-outline" size={16} color={palette.accent} />
          <Text style={[styles.helperText, { color: palette.accent }]}>
            Paste from clipboard
          </Text>
        </Pressable>

        {normalizedPreview ? (
          <Pressable
            onPress={() => tryAutoFillTitle(normalizedPreview)}
            disabled={fetchingTitle}
            style={[
              styles.helperBtn,
              { backgroundColor: palette.surfaceMuted },
            ]}>
            {fetchingTitle ? (
              <ActivityIndicator size="small" color={palette.textSecondary} />
            ) : (
              <Ionicons name="sparkles-outline" size={15} color={palette.text} />
            )}
            <Text style={[styles.helperText, { color: palette.text }]}>
              Fetch title
            </Text>
          </Pressable>
        ) : null}
      </View>

      {isDuplicate ? (
        <View style={[styles.warnBox, { backgroundColor: palette.warningSoft }]}>
          <Ionicons name="warning-outline" size={16} color={palette.warning} />
          <Text style={[styles.warnText, { color: palette.warning }]}>
            This URL is already in your Link saver.
          </Text>
        </View>
      ) : null}

      <AppInput
        label="Title (optional — auto-filled if blank)"
        value={title}
        onChangeText={setTitle}
        placeholder="Page title"
      />

      <AppInput
        label="Description (optional)"
        value={description}
        onChangeText={setDescription}
        placeholder="Why you saved this link..."
        multiline
        numberOfLines={3}
        style={styles.multiline}
        textAlignVertical="top"
      />

      <AppInput
        label="Tags (comma separated)"
        value={tagsText}
        onChangeText={setTagsText}
        placeholder="reading, tools, dev"
        autoCapitalize="none"
      />

      <View
        style={[
          styles.switchRow,
          { backgroundColor: palette.background, borderColor: palette.border },
        ]}>
        <Text style={[styles.switchLabel, { color: palette.text }]}>Mark as favorite</Text>
        <Switch
          value={isFavorite}
          onValueChange={setIsFavorite}
          trackColor={{ false: palette.surfaceMuted, true: palette.accent }}
        />
      </View>

      <AppButton
        title={editing ? 'Save changes' : 'Save link'}
        onPress={handleSave}
        loading={saveLink.isPending}
      />

      {editing ? (
        <AppButton
          title="Delete link"
          variant="danger"
          onPress={handleDelete}
          loading={deleteLink.isPending}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  helperRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: -6,
  },
  helperBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.control,
  },
  helperText: {
    fontSize: 13,
    fontFamily: FontFamily.semibold,
  },
  warnBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radius.control,
  },
  warnText: {
    fontSize: 13,
    fontFamily: FontFamily.semibold,
    flex: 1,
  },
  multiline: {
    minHeight: 84,
    paddingTop: 10,
    paddingBottom: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.control,
    borderWidth: 1,
  },
  switchLabel: {
    fontSize: 14,
    fontFamily: FontFamily.semibold,
  },
});
