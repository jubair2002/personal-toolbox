import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonListCard } from '@/components/ui/skeleton';
import { FontFamily, Radius, Spacing } from '@/constants/design';
import { useNotes } from '@/features/notes/hooks';
import { NoteModal } from '@/features/notes/note-modal';
import { usePalette } from '@/hooks/use-palette';
import { formatShortDate } from '@/lib/dates';

export default function NoteDetailScreen() {
  const palette = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: notes = [], isLoading } = useNotes();
  const [editOpen, setEditOpen] = useState(false);

  const note = notes.find((n) => n.id === id) ?? null;

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <PageHeader
          title={note?.title ?? 'Note'}
          subtitle={note ? `Updated ${formatShortDate(note.updated_at)}` : undefined}
          onBack={() => router.back()}
          right={
            note ? (
              <AppButton
                title="Edit"
                variant="secondary"
                onPress={() => setEditOpen(true)}
                style={styles.editBtn}
              />
            ) : null
          }
        />

        <View style={styles.body}>
          {isLoading ? (
            <SkeletonListCard rows={2} />
          ) : !note ? (
            <Card>
              <EmptyState
                icon="document-text-outline"
                title="Note not found"
                subtitle="It may have been deleted."
                actionTitle="Back to notes"
                onAction={() => router.back()}
              />
            </Card>
          ) : (
            <Card>
              {note.pinned ? (
                <Text style={[styles.pinnedBadge, { color: palette.accent }]}>PINNED</Text>
              ) : null}
              <Text style={[styles.bodyText, { color: palette.text }]}>
                {note.body || 'Empty note.'}
              </Text>
              {note.tags.length > 0 ? (
                <View style={styles.tagWrap}>
                  {note.tags.map((tag) => (
                    <View
                      key={tag}
                      style={[styles.tagChip, { backgroundColor: palette.surfaceMuted }]}>
                      <Text style={[styles.tagText, { color: palette.textSecondary }]}>
                        #{tag}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </Card>
          )}
        </View>
      </ScrollView>

      <NoteModal
        visible={editOpen}
        editing={note}
        onClose={() => setEditOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingBottom: 32 },
  editBtn: { minHeight: 40, paddingHorizontal: 14 },
  body: {
    paddingHorizontal: Spacing.screenPadding,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  pinnedBadge: {
    fontSize: 11,
    fontFamily: FontFamily.bold,
    letterSpacing: 0.6,
  },
  bodyText: {
    fontSize: 15,
    lineHeight: 23,
    fontFamily: FontFamily.medium,
  },
  tagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
  },
  tagChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radius.chip,
  },
  tagText: {
    fontSize: 12,
    fontFamily: FontFamily.semibold,
  },
});
