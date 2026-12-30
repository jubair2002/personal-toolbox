import Ionicons from '@expo/vector-icons/Ionicons';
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
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonListCard } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { FontFamily, Radius, Spacing, TouchTarget } from '@/constants/design';
import { DocumentModal } from '@/features/documents/document-modal';
import {
  shareDocumentFile,
  useDeleteDocument,
  useDocuments,
  type DocumentItem,
} from '@/features/documents/hooks';
import { usePalette } from '@/hooks/use-palette';

export default function DocumentsToolScreen() {
  const palette = usePalette();
  const toast = useToast();
  const { data: documents = [], isLoading, error, refetch, isRefetching } = useDocuments();
  const deleteDoc = useDeleteDocument();

  const [docModalVisible, setDocModalVisible] = useState(false);
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<DocumentItem | null>(null);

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
          title="Documents"
          subtitle={`${documents.length} private file${documents.length === 1 ? '' : 's'}`}
          onBack={() => router.back()}
          right={
            <Pressable
              onPress={() => setDocModalVisible(true)}
              style={[styles.addBtn, { backgroundColor: palette.accent }]}>
              <Ionicons name="add" size={18} color={palette.onAccent} />
              <Text style={[styles.addBtnText, { color: palette.onAccent }]}>File</Text>
            </Pressable>
          }
        />

        <View style={styles.body}>
          {isLoading ? (
            <SkeletonListCard rows={3} />
          ) : error ? (
            <Card>
              <EmptyState
                icon="alert-circle-outline"
                title="Could not load documents"
                subtitle={error instanceof Error ? error.message : 'Please try again.'}
                actionTitle="Retry"
                onAction={() => refetch()}
              />
            </Card>
          ) : documents.length === 0 ? (
            <Card>
              <EmptyState
                icon="folder-outline"
                title="No documents stored"
                subtitle="Upload important images to your private Supabase storage folder."
                actionTitle="Upload document"
                onAction={() => setDocModalVisible(true)}
              />
            </Card>
          ) : (
            <Card style={styles.listCard}>
              {documents.map((doc, idx) => (
                <View
                  key={doc.id}
                  style={[
                    styles.itemRow,
                    idx > 0 && {
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderTopColor: palette.border,
                    },
                  ]}>
                  <View style={[styles.iconBox, { backgroundColor: palette.surfaceMuted }]}>
                    <Ionicons name="document-outline" size={19} color={palette.textSecondary} />
                  </View>
                  <View style={styles.rowText}>
                    <Text style={[styles.rowTitle, { color: palette.text }]} numberOfLines={1}>
                      {doc.title}
                    </Text>
                    <Text style={[styles.rowMeta, { color: palette.textSecondary }]}>
                      {doc.expiry_date ? `Expires ${doc.expiry_date}` : 'No expiry date'}
                    </Text>
                  </View>
                  <View style={styles.actions}>
                    <Pressable
                      onPress={() =>
                        shareDocumentFile(doc).catch((err) =>
                          toast.error(err instanceof Error ? err.message : 'Could not open file.')
                        )
                      }
                      style={[styles.openBtn, { backgroundColor: palette.accentSoft }]}>
                      <Text style={[styles.openText, { color: palette.accent }]}>Open</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setConfirmDeleteDoc(doc)}
                      hitSlop={10}
                      accessibilityLabel={`Delete ${doc.title}`}>
                      <Ionicons name="trash-outline" size={19} color={palette.expense} />
                    </Pressable>
                  </View>
                </View>
              ))}
            </Card>
          )}
        </View>
      </ScrollView>

      <DocumentModal visible={docModalVisible} onClose={() => setDocModalVisible(false)} />

      <ConfirmDialog
        visible={Boolean(confirmDeleteDoc)}
        title="Delete document?"
        message={`Delete "${confirmDeleteDoc?.title ?? ''}" from your private storage?`}
        confirmLabel="Delete"
        destructive
        loading={deleteDoc.isPending}
        onCancel={() => setConfirmDeleteDoc(null)}
        onConfirm={() => {
          if (!confirmDeleteDoc) return;
          deleteDoc.mutate(confirmDeleteDoc, {
            onSuccess: () => {
              setConfirmDeleteDoc(null);
              toast.success('Document deleted.');
            },
            onError: (err) => {
              toast.error(err instanceof Error ? err.message : 'Delete failed.');
            },
          });
        }}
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
  itemRow: {
    minHeight: TouchTarget.minHeight + 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 15, fontFamily: FontFamily.semibold },
  rowMeta: { fontSize: 13, fontFamily: FontFamily.medium },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  openBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9 },
  openText: { fontSize: 12, fontFamily: FontFamily.bold },
});
