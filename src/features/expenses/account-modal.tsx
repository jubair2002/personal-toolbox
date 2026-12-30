import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountInput } from '@/components/ui/amount-input';
import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { SheetModal } from '@/components/ui/sheet-modal';
import { useToast } from '@/components/ui/toast';
import { ACCOUNT_TYPES, type AccountType } from '@/features/expenses/constants';
import {
  useDeleteAccount,
  useSaveAccount,
  type AccountBalance,
} from '@/features/expenses/hooks';
import { usePalette } from '@/hooks/use-palette';
import { sanitizeAmountInput, validateAmountInput } from '@/lib/money';

type AccountModalProps = {
  visible: boolean;
  editing: AccountBalance | null;
  currency: string;
  onClose: () => void;
};

export function AccountModal({ visible, editing, currency, onClose }: AccountModalProps) {
  return (
    <SheetModal
      visible={visible}
      title={editing ? 'Edit account' : 'New account'}
      onClose={onClose}>
      {visible ? (
        <AccountForm
          key={editing?.id ?? 'new'}
          editing={editing}
          currency={currency}
          onClose={onClose}
        />
      ) : null}
    </SheetModal>
  );
}

function AccountForm({
  editing,
  currency,
  onClose,
}: {
  editing: AccountBalance | null;
  currency: string;
  onClose: () => void;
}) {
  const palette = usePalette();
  const toast = useToast();
  const saveAccount = useSaveAccount();
  const deleteAccount = useDeleteAccount();

  const [name, setName] = useState(editing?.name ?? '');
  const [type, setType] = useState<AccountType>((editing?.type as AccountType) ?? 'cash');
  const [openingBalance, setOpeningBalance] = useState(
    editing ? sanitizeAmountInput(String(editing.opening_balance)) : '0'
  );
  const [balanceError, setBalanceError] = useState('');

  async function handleSave() {
    if (!name.trim()) {
      Alert.alert('Name required', 'Enter a name such as Cash, bKash, or Dutch-Bangla Bank.');
      return;
    }
    const check = validateAmountInput(openingBalance, {
      allowZero: true,
      required: true,
      label: 'Opening balance',
    });
    if (!check.valid || check.value === null) {
      setBalanceError(check.valid ? 'Opening balance is required.' : check.error);
      return;
    }
    setBalanceError('');
    const parsed = check.value;

    try {
      await saveAccount.mutateAsync({
        id: editing?.id,
        name,
        type,
        opening_balance: parsed,
      });
      toast.success(editing ? 'Account updated.' : 'Account created.');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save.');
    }
  }

  function handleDelete() {
    if (!editing) return;
    Alert.alert(
      'Delete account?',
      `Deleting "${editing.name}" will also remove transactions linked to this account.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAccount.mutateAsync(editing.id);
              toast.success('Account deleted.');
              onClose();
            } catch (err) {
              toast.error(err instanceof Error ? err.message : 'Delete failed.');
            }
          },
        },
      ]
    );
  }

  return (
    <>
      <AppInput
        label="Account name"
        value={name}
        onChangeText={setName}
        placeholder="Cash, bKash, or City Bank"
        autoCapitalize="words"
      />

      <View style={styles.section}>
        <Text style={[styles.label, { color: palette.textSecondary }]}>Account type</Text>
        <View style={styles.typeGrid}>
          {ACCOUNT_TYPES.map((item) => {
            const active = item.value === type;
            return (
              <Pressable
                key={item.value}
                onPress={() => setType(item.value)}
                style={[
                  styles.typeChip,
                  {
                    backgroundColor: active ? palette.accentSoft : palette.surfaceMuted,
                    borderColor: active ? palette.accent : palette.border,
                  },
                ]}>
                <Ionicons
                  name={item.icon}
                  size={16}
                  color={active ? palette.accent : palette.textSecondary}
                />
                <Text
                  style={[
                    styles.typeLabel,
                    { color: active ? palette.accent : palette.text },
                  ]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <AmountInput
        label={`Opening balance (${currency})`}
        value={openingBalance}
        onChangeValue={(next) => {
          setOpeningBalance(next);
          if (balanceError) setBalanceError('');
        }}
        currency={currency}
        error={balanceError}
      />

      <AppButton
        title={editing ? 'Save changes' : 'Create account'}
        onPress={handleSave}
        loading={saveAccount.isPending}
      />

      {editing ? (
        <AppButton
          title="Delete account"
          variant="danger"
          onPress={handleDelete}
          loading={deleteAccount.isPending}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  typeLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
});
