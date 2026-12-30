import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterChips } from '@/components/ui/filter-chips';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonListCard } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { FontFamily, Radius, Spacing, TouchTarget } from '@/constants/design';
import {
  useDeleteLink,
  useLinks,
  useUpdateLinkFlags,
  type SavedLink,
} from '@/features/links/hooks';
import { LinkModal } from '@/features/links/link-modal';
import { usePalette } from '@/hooks/use-palette';
import { exportRowsAsCsv } from '@/lib/csv-export';
import { extractDomain } from '@/lib/url';

type LinkFilter = 'all' | 'unread' | 'favorites';

export default function LinksToolScreen() {
  const palette = usePalette();
  const toast = useToast();
  const { data: links = [], isLoading, error, refetch, isRefetching } = useLinks();
  const updateFlags = useUpdateLinkFlags();
  const deleteLink = useDeleteLink();

  const [filter, setFilter] = useState<LinkFilter>('all');
  const [search, setSearch] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<SavedLink | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SavedLink | null>(null);

  const counts = useMemo(
    () => ({
      all: links.length,
      unread: links.filter((l) => !l.is_read).length,
      favorites: links.filter((l) => l.is_favorite).length,
    }),
    [links]
  );

  const visibleLinks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return links.filter((link) => {
      if (filter === 'unread' && link.is_read) return false;
      if (filter === 'favorites' && !link.is_favorite) return false;
      if (!q) return true;
      const hay = `${link.title} ${link.url} ${link.description} ${link.tags.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [links, filter, search]);

  async function handleOpen(link: SavedLink) {
    if (!link.is_read) {
      updateFlags.mutate({ id: link.id, is_read: true });
    }
    try {
      await WebBrowser.openBrowserAsync(link.url);
    } catch {
      toast.error('Could not open this URL.');
    }
  }

  async function handleCopy(link: SavedLink) {
    try {
      await Clipboard.setStringAsync(link.url);
      toast.success('Link copied to clipboard.');
    } catch {
      toast.error('Could not copy link.');
    }
  }

  async function handleShare(link: SavedLink) {
    try {
      await Share.share({
        message: link.title ? `${link.title}\n${link.url}` : link.url,
        url: link.url,
      });
    } catch {
      toast.error('Could not share link.');
    }
  }

  async function handleExportCsv() {
    if (links.length === 0) {
      toast.warning('No links to export.');
      return;
    }
    try {
      await exportRowsAsCsv(
        'links',
        ['Title', 'URL', 'Description', 'Tags', 'Favorite', 'Read', 'Saved At'],
        links.map((l) => [
          l.title,
          l.url,
          l.description,
          l.tags.join('; '),
          l.is_favorite ? 'yes' : 'no',
          l.is_read ? 'yes' : 'no',
          l.created_at,
        ])
      );
      toast.success('Exported links CSV.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed.');
    }
  }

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
          title="Link saver"
          subtitle={`${counts.unread} unread • ${counts.all} saved`}
          onBack={() => router.back()}
          right={
            <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
              <Pressable
                onPress={handleExportCsv}
                hitSlop={6}
                accessibilityLabel="Export links CSV"
                style={[
                  styles.iconBtn,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}>
                <Ionicons name="download-outline" size={18} color={palette.textSecondary} />
              </Pressable>
              <Pressable
                onPress={() => {
                  setEditing(null);
                  setModalVisible(true);
                }}
                style={[styles.addBtn, { backgroundColor: palette.accent }]}>
                <Ionicons name="add" size={18} color={palette.onAccent} />
                <Text style={[styles.addBtnText, { color: palette.onAccent }]}>Add</Text>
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
              placeholder="Search title, URL, description, tag..."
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

          <FilterChips<LinkFilter>
            options={[
              { value: 'all', label: 'All', count: counts.all },
              { value: 'unread', label: 'Unread', count: counts.unread },
              { value: 'favorites', label: 'Favorites', count: counts.favorites },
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
                title="Could not load links"
                subtitle={error instanceof Error ? error.message : 'Please try again.'}
                actionTitle="Retry"
                onAction={() => refetch()}
              />
            </Card>
          ) : visibleLinks.length === 0 ? (
            <Card>
              <EmptyState
                icon="bookmark-outline"
                title={search ? 'No matching links' : 'No saved links yet'}
                subtitle={
                  search
                    ? 'Try a different keyword or filter.'
                    : 'Paste articles, videos, or tools to read later.'
                }
                actionTitle={search ? 'Clear search' : 'Save a link'}
                onAction={() => {
                  if (search) {
                    setSearch('');
                  } else {
                    setEditing(null);
                    setModalVisible(true);
                  }
                }}
              />
            </Card>
          ) : (
            <Card style={styles.listCard}>
              {visibleLinks.map((link, idx) => {
                const domain = extractDomain(link.url);
                const displayTitle = link.title || domain;

                return (
                  <View
                    key={link.id}
                    style={[
                      styles.itemBlock,
                      idx > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: palette.border,
                      },
                    ]}>
                    <Pressable onPress={() => handleOpen(link)} style={styles.rowTop}>
                      <View style={[styles.iconBox, { backgroundColor: palette.surfaceMuted }]}>
                        <Ionicons
                          name={link.is_favorite ? 'bookmark' : 'link-outline'}
                          size={19}
                          color={link.is_favorite ? palette.warning : palette.accent}
                        />
                      </View>
                      <View style={styles.rowText}>
                        <View style={styles.titleLine}>
                          {!link.is_read ? (
                            <View style={[styles.unreadDot, { backgroundColor: palette.accent }]} />
                          ) : null}
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.rowTitle,
                              {
                                color: link.is_read ? palette.textSecondary : palette.text,
                              },
                            ]}>
                            {displayTitle}
                          </Text>
                        </View>
                        <Text
                          numberOfLines={1}
                          style={[styles.domainText, { color: palette.textSecondary }]}>
                          {domain}
                          {link.is_read ? ' • Read' : ' • Unread'}
                        </Text>
                        {link.tags.length > 0 ? (
                          <View style={styles.tagRow}>
                            {link.tags.slice(0, 4).map((tag) => (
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
                      </View>
                    </Pressable>

                    <View style={styles.actionBar}>
                      <Pressable
                        onPress={() =>
                          updateFlags.mutate({ id: link.id, is_favorite: !link.is_favorite })
                        }
                        hitSlop={8}
                        accessibilityLabel="Toggle favorite"
                        style={styles.iconAction}>
                        <Ionicons
                          name={link.is_favorite ? 'star' : 'star-outline'}
                          size={18}
                          color={link.is_favorite ? palette.warning : palette.textSecondary}
                        />
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          setEditing(link);
                          setModalVisible(true);
                        }}
                        hitSlop={8}
                        accessibilityLabel="Edit link"
                        style={styles.iconAction}>
                        <Ionicons name="create-outline" size={18} color={palette.textSecondary} />
                      </Pressable>
                      <Pressable
                        onPress={() => handleCopy(link)}
                        hitSlop={8}
                        accessibilityLabel="Copy link"
                        style={styles.iconAction}>
                        <Ionicons name="copy-outline" size={17} color={palette.textSecondary} />
                      </Pressable>
                      <Pressable
                        onPress={() => handleShare(link)}
                        hitSlop={8}
                        accessibilityLabel="Share link"
                        style={styles.iconAction}>
                        <Ionicons name="share-outline" size={18} color={palette.textSecondary} />
                      </Pressable>
                      <Pressable
                        onPress={() => setConfirmDelete(link)}
                        hitSlop={8}
                        accessibilityLabel="Delete link"
                        style={styles.iconAction}>
                        <Ionicons name="trash-outline" size={17} color={palette.expense} />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </Card>
          )}
        </View>
      </ScrollView>

      <LinkModal
        visible={modalVisible}
        editing={editing}
        existingLinks={links}
        onClose={() => setModalVisible(false)}
      />

      <ConfirmDialog
        visible={Boolean(confirmDelete)}
        title="Delete link?"
        message={`Remove "${confirmDelete?.title || confirmDelete?.url || ''}"?`}
        confirmLabel="Delete"
        destructive
        loading={deleteLink.isPending}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (!confirmDelete) return;
          deleteLink.mutate(confirmDelete.id, {
            onSuccess: (res) => {
              setConfirmDelete(null);
              toast.success(res.offline ? 'Deleted offline.' : 'Link deleted.');
            },
            onError: (err) => toast.error(err instanceof Error ? err.message : 'Delete failed.'),
          });
        }}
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
  itemBlock: { paddingVertical: Spacing.md, gap: Spacing.xs },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  rowText: { flex: 1, gap: 3 },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    flexShrink: 0,
  },
  rowTitle: { fontSize: 15, fontFamily: FontFamily.semibold, flex: 1 },
  domainText: { fontSize: 12, fontFamily: FontFamily.medium },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  tagChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.chip,
  },
  tagText: { fontSize: 11, fontFamily: FontFamily.semibold },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingLeft: 52,
    paddingTop: 4,
  },
  iconAction: { padding: 4 },
});
