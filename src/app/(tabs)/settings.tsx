import Ionicons from '@expo/vector-icons/Ionicons';
import { format } from 'date-fns';
import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { Avatar } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { FilterChips } from '@/components/ui/filter-chips';
import { ListRow } from '@/components/ui/list-row';
import { PageHeader } from '@/components/ui/page-header';
import { useToast } from '@/components/ui/toast';
import { FontFamily, Radius, Spacing } from '@/constants/design';
import {
  useAvatarUrl,
  useProfile,
  useUpdateProfile,
  useUploadAvatar,
} from '@/features/profile/use-profile';
import { usePalette } from '@/hooks/use-palette';
import { useAuth } from '@/lib/auth';
import { sendTestReminder } from '@/lib/notifications';
import { usePreferences, type ThemeMode } from '@/lib/preferences';
import { registerPushToken } from '@/lib/push';
import { supabase } from '@/lib/supabase';

export default function SettingsScreen() {
  const palette = usePalette();
  const toast = useToast();
  const { user, signOut } = useAuth();
  const { themeMode, setThemeMode, hideBalances, setHideBalances } = usePreferences();
  const { data: profile, isLoading, error } = useProfile();
  const { data: avatarUrl } = useAvatarUrl(profile?.avatar_path);
  const updateProfile = useUpdateProfile();
  const uploadAvatar = useUploadAvatar();

  const [editingOpen, setEditingOpen] = useState(false);
  const [fullNameDraft, setFullNameDraft] = useState<string | null>(null);
  const [currencyDraft, setCurrencyDraft] = useState<string | null>(null);
  const [currencyError, setCurrencyError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [permStatus, setPermStatus] = useState<string>(
    Platform.OS === 'web' ? 'Mobile only' : 'Checking...'
  );

  const fullName = fullNameDraft ?? profile?.full_name ?? '';
  const currency = currencyDraft ?? profile?.currency ?? 'BDT';
  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'User';
  const memberSince = profile?.created_at
    ? format(new Date(profile.created_at), 'MMM yyyy')
    : '—';

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    Notifications.getPermissionsAsync()
      .then((res) => {
        if (!active) return;
        setPermStatus(res.granted ? 'Allowed' : res.canAskAgain ? 'Not granted' : 'Blocked');
      })
      .catch(() => {
        if (active) setPermStatus('Unknown');
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleChangePhoto() {
    try {
      const updated = await uploadAvatar.mutateAsync();
      if (updated) {
        toast.success('Profile photo updated.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update profile picture.');
    }
  }

  async function handleSave() {
    const trimmedCurrency = currency.trim().toUpperCase();
    if (trimmedCurrency.length !== 3) {
      setCurrencyError('Use a 3-letter code such as BDT or USD.');
      return;
    }
    setCurrencyError('');

    try {
      await updateProfile.mutateAsync({
        full_name: fullName,
        currency: trimmedCurrency,
      });
      setFullNameDraft(null);
      setCurrencyDraft(null);
      setEditingOpen(false);
      toast.success('Profile saved.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  async function handlePushSetup() {
    if (!user?.id) return;
    setPushLoading(true);
    try {
      const result = await registerPushToken(user.id);
      if (result.status === 'registered') {
        setPermStatus('Allowed');
        toast.success('Device registered for push alerts.');
      } else {
        toast.warning(result.message ?? 'Could not register this device.');
      }
    } finally {
      setPushLoading(false);
    }
  }

  async function handleTestReminder() {
    if (Platform.OS === 'web') {
      toast.warning('Local reminders run on Android and iOS.');
      return;
    }

    try {
      const ok = await sendTestReminder();
      setPermStatus(ok ? 'Allowed' : 'Blocked');
      if (!ok) {
        toast.warning('Allow notifications in phone settings first.');
        return;
      }
      toast.success('Test reminder scheduled for 5 seconds.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Test failed.');
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    try {
      const { error: deleteErr } = await supabase.functions.invoke('delete-account');
      if (deleteErr) throw deleteErr;
      setDeleteConfirmOpen(false);
      await signOut();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Account deletion failed.');
    } finally {
      setDeleting(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sign out failed.');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}>
        <PageHeader title="Profile" subtitle={`Member since ${memberSince}`} />

        <View style={styles.body}>
          {/* Account */}
          <View style={styles.identity}>
            <Avatar
              uri={avatarUrl}
              name={displayName}
              size={84}
              loading={uploadAvatar.isPending}
              onEdit={handleChangePhoto}
            />
            <Text style={[styles.name, { color: palette.text }]}>{displayName}</Text>
            <Text style={[styles.email, { color: palette.textSecondary }]}>
              {user?.email ?? ''}
            </Text>
          </View>

          <Text style={[styles.groupLabel, { color: palette.textSecondary }]}>Account</Text>
          <Card style={styles.menuCard}>
            <Pressable
              onPress={() => setEditingOpen((prev) => !prev)}
              style={styles.expandRow}>
              <View style={[styles.menuIcon, { backgroundColor: palette.surfaceMuted }]}>
                <Ionicons name="person-outline" size={18} color={palette.textSecondary} />
              </View>
              <View style={styles.menuText}>
                <Text style={[styles.menuTitle, { color: palette.text }]}>Personal info</Text>
                <Text style={[styles.menuSub, { color: palette.textSecondary }]}>
                  {displayName} • {profile?.currency ?? 'BDT'}
                </Text>
              </View>
              <Ionicons
                name={editingOpen ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={palette.textSecondary}
              />
            </Pressable>

            {editingOpen ? (
              <View style={[styles.editForm, { borderTopColor: palette.border }]}>
                {isLoading ? (
                  <ActivityIndicator color={palette.accent} />
                ) : error ? (
                  <Text style={{ color: palette.expense }}>
                    {error instanceof Error ? error.message : 'Could not load profile'}
                  </Text>
                ) : (
                  <>
                    <AppInput
                      label="Full name"
                      value={fullName}
                      onChangeText={setFullNameDraft}
                      placeholder="Your name"
                      autoCapitalize="words"
                    />
                    <AppInput
                      label="Currency code"
                      value={currency}
                      onChangeText={(next) => {
                        setCurrencyDraft(next);
                        if (currencyError) setCurrencyError('');
                      }}
                      placeholder="BDT"
                      error={currencyError}
                      autoCapitalize="characters"
                      maxLength={3}
                    />
                    <AppButton
                      title="Save changes"
                      onPress={handleSave}
                      loading={updateProfile.isPending}
                    />
                  </>
                )}
              </View>
            ) : null}
          </Card>

          {/* Preferences */}
          <Text style={[styles.groupLabel, { color: palette.textSecondary }]}>Preferences</Text>
          <Card style={styles.prefCard}>
            <View style={styles.themeBlock}>
              <Text style={[styles.menuTitle, { color: palette.text }]}>Theme</Text>
              <FilterChips<ThemeMode>
                options={[
                  { value: 'system', label: 'System' },
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                ]}
                value={themeMode}
                onChange={setThemeMode}
              />
            </View>

            <View style={[styles.switchRow, { borderTopColor: palette.border }]}>
              <View style={[styles.menuIcon, { backgroundColor: palette.surfaceMuted }]}>
                <Ionicons name="eye-off-outline" size={18} color={palette.textSecondary} />
              </View>
              <View style={styles.menuText}>
                <Text style={[styles.menuTitle, { color: palette.text }]}>Hide balances</Text>
                <Text style={[styles.menuSub, { color: palette.textSecondary }]}>
                  Mask amounts on Home, Money & Tools
                </Text>
              </View>
              <Switch
                value={hideBalances}
                onValueChange={setHideBalances}
                trackColor={{ false: palette.surfaceMuted, true: palette.accent }}
              />
            </View>
          </Card>

          {/* Notifications */}
          <Text style={[styles.groupLabel, { color: palette.textSecondary }]}>
            Notifications
          </Text>
          <Card style={styles.menuCard}>
            <ListRow
              icon="shield-checkmark-outline"
              title="Permission status"
              trailingText={permStatus}
              trailingTone={
                permStatus === 'Allowed'
                  ? 'income'
                  : permStatus === 'Blocked'
                    ? 'expense'
                    : 'default'
              }
            />
            <ListRow
              icon="pulse-outline"
              title="Push alerts"
              subtitle="Register this device for website alerts"
              showDivider
              showChevron={!pushLoading}
              trailing={
                pushLoading ? <ActivityIndicator size="small" color={palette.accent} /> : undefined
              }
              disabled={pushLoading}
              onPress={handlePushSetup}
            />
            <ListRow
              icon="notifications-outline"
              title="Send test reminder"
              subtitle="Schedule a local notification in 5 seconds"
              showDivider
              showChevron
              onPress={handleTestReminder}
            />
          </Card>

          {/* Session & danger zone */}
          <View style={styles.signOutBlock}>
            <AppButton
              title="Sign out"
              variant="secondary"
              onPress={handleSignOut}
              loading={signingOut}
            />
          </View>

          <Card style={styles.menuCard}>
            <ListRow
              icon="trash-outline"
              title="Delete account"
              subtitle="Permanently remove your profile, records, and files"
              destructive
              showChevron={!deleting}
              trailing={
                deleting ? <ActivityIndicator size="small" color={palette.expense} /> : undefined
              }
              disabled={deleting}
              onPress={() => setDeleteConfirmOpen(true)}
            />
          </Card>
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={deleteConfirmOpen}
        title="Delete account permanently?"
        message="This removes your profile, all finance, task, note, loan, and monitor records, plus all uploaded files. This cannot be undone."
        confirmLabel="Delete forever"
        destructive
        loading={deleting}
        onCancel={() => setDeleteConfirmOpen(false)}
        onConfirm={handleDeleteAccount}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingBottom: 116 },
  body: {
    paddingHorizontal: Spacing.screenPadding,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: Spacing.md,
  },
  identity: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: Spacing.sm,
  },
  name: {
    fontSize: 22,
    fontFamily: FontFamily.bold,
    marginTop: Spacing.xs,
  },
  email: {
    fontSize: 13,
    fontFamily: FontFamily.medium,
  },
  groupLabel: {
    fontSize: 12,
    fontFamily: FontFamily.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: Spacing.sm,
    marginBottom: -4,
    paddingHorizontal: 4,
  },
  menuCard: {
    paddingVertical: Spacing.xs,
    gap: 0,
  },
  prefCard: {
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  themeBlock: {
    gap: Spacing.sm,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.md,
  },
  expandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuText: {
    flex: 1,
    gap: 2,
  },
  menuTitle: {
    fontSize: 15,
    fontFamily: FontFamily.semibold,
  },
  menuSub: {
    fontSize: 13,
    fontFamily: FontFamily.medium,
  },
  editForm: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    gap: Spacing.md,
  },
  signOutBlock: {
    marginTop: Spacing.md,
  },
});
