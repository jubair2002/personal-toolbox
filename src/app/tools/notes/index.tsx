import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRow } from '@/components/ui/list-row';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonListCard } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { FontFamily, Radius, Spacing, TouchTarget } from '@/constants/design';
import { useNotes } from '@/features/notes/hooks';
import { NoteModal } from '@/features/notes/note-modal';
import { usePalette } from '@/hooks/use-palette';
import { exportRowsAsCsv } from '@/lib/csv-export';

export default function NotesToolScreen() {
  const palette = usePalette();
  const toast = useToast();
  const { data: notes = [], isLoading, error, refetch, isRefetching } = useNotes();
  const [search, setSearch] = useState('');
  const [modalVisible, setModalVisible] = useState(false);

  async function handleExportNotes() {
    if (notes.length === 0) {
      toast.warning('No notes to export.');
      return;
    }
    try {
      await exportRowsAsCsv(
        'notes',
        ['Title', 'Body', 'Tags', 'Pinned', 'Updated'],
        notes.map((n) => [n.title, n.body, n.tags.join('; '), n.pinned ? 'yes' : 'no', n.updated_at])
      );
      toast.success('Exported notes CSV.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed.');
    }
  }

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((n) => {
      const hay = `${n.title} ${n.body} ${n.tags.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [notes, search]);

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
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
          title="Notes"
          subtitle={`${notes.length} note${notes.length === 1 ? '' : 's'}`}
          onBack={() => router.back()}
          right={
            <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
              <Pressable
                onPress={handleExportNotes}
                hitSlop={6}
                accessibilityLabel="Export notes CSV"
                style={[
                  styles.iconBtn,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}>
                <Ionicons name="download-outline" size={18} color={palette.textSecondary} />
              </Pressable>
              <Pressable
                onPress={() => setModalVisible(true)}
                style={[styles.addBtn, { backgroundColor: palette.accent }]}>
                <Ionicons name="add" size={18} color={palette.onAccent} />
                <Text style={[styles.addBtnText, { color: palette.onAccent }]}>Note</Text>
              </Pressable>
            </View>
          }
        />

        <View style={styles.body}>
          <View
            style={[
              styles.searchWrap,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <Ionicons name="search-outline" size={18} color={palette.textSecondary} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search title, body, or tags..."
              placeholderTextColor={palette.textSecondary}
              style={[styles.searchInput, { color: palette.text }]}
              autoCorrect={false}
            />
            {search ? (
              <Pressable onPress={() => setSearch('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={palette.textSecondary} />
              </Pressable>
            ) : null}
          </View>

          {isLoading ? (
            <SkeletonListCard rows={4} />
          ) : error ? (
            <Card>
              <EmptyState
                icon="alert-circle-outline"
                title="Could not load notes"
                subtitle={error instanceof Error ? error.message : 'Please try again.'}
                actionTitle="Retry"
                onAction={() => refetch()}
              />
            </Card>
          ) : filteredNotes.length === 0 ? (
            <Card>
              <EmptyState
                icon="document-text-outline"
                title={search ? 'No matching notes' : 'No notes yet'}
                subtitle={
                  search
                    ? 'Try a different search word.'
                    : 'Save quick notes, checklists, or ideas with tags.'
                }
                actionTitle={search ? 'Clear search' : 'Add note'}
                onAction={() => (search ? setSearch('') : setModalVisible(true))}
              />
            </Card>
          ) : (
            <Card style={styles.listCard}>
              {filteredNotes.map((note, idx) => (
                <ListRow
                  key={note.id}
                  icon={note.pinned ? 'pin' : 'document-text-outline'}
                  iconColor={note.pinned ? palette.accent : palette.textSecondary}
                  iconBg={note.pinned ? palette.accentSoft : palette.surfaceMuted}
                  title={note.title}
                  subtitle={
                    note.body || (note.tags.length > 0 ? note.tags.join(', ') : 'Empty note')
                  }
                  showDivider={idx > 0}
                  showChevron
                  onPress={() => router.push(`/tools/notes/${note.id}`)}
                />
              ))}
            </Card>
          )}
        </View>
      </ScrollView>

      <NoteModal
        visible={modalVisible}
        editing={null}
        onClose={() => setModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingBottom: 32 },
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
  addBtnText: { fontSize: 13, fontFamily: FontFamily.bold },
  body: {
    paddingHorizontal: Spacing.screenPadding,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  searchWrap: {
    minHeight: TouchTarget.minHeight,
    borderRadius: Radius.control,
    borderWidth: 1,
    paddingHorizontal: Spacing.md + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: FontFamily.medium,
    minHeight: TouchTarget.minHeight - 2,
  },
  listCard: { paddingVertical: Spacing.xs, gap: 0 },
});
