import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountInput } from '@/components/ui/amount-input';
import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { NativeDateField } from '@/components/ui/native-date-field';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SheetModal } from '@/components/ui/sheet-modal';
import { useToast } from '@/components/ui/toast';
import type { TransactionType } from '@/features/expenses/constants';
import {
  useDeleteTransaction,
  useSaveTransaction,
  type AccountBalance,
  type Category,
  type Transaction,
} from '@/features/expenses/hooks';
import { usePalette } from '@/hooks/use-palette';
import { sanitizeAmountInput, validateAmountInput } from '@/lib/money';

type TransactionModalProps = {
  visible: boolean;
  editing: Transaction | null;
  defaultType?: TransactionType;
  accounts: AccountBalance[];
  categories: Category[];
  currency: string;
  onClose: () => void;
};

export function TransactionModal({
  visible,
  editing,
  defaultType = 'expense',
  accounts,
  categories,
  currency,
  onClose,
}: TransactionModalProps) {
  return (
    <SheetModal
      visible={visible}
      title={editing ? 'Edit transaction' : 'Record transaction'}
      onClose={onClose}>
      {visible ? (
        <TransactionForm
          key={editing?.id ?? `new-${defaultType}`}
          editing={editing}
          defaultType={defaultType}
          accounts={accounts}
          categories={categories}
          currency={currency}
          onClose={onClose}
        />
      ) : null}
    </SheetModal>
  );
}

function TransactionForm({
  editing,
  defaultType,
  accounts,
  categories,
  currency,
  onClose,
}: {
  editing: Transaction | null;
  defaultType: TransactionType;
  accounts: AccountBalance[];
  categories: Category[];
  currency: string;
  onClose: () => void;
}) {
  const palette = usePalette();
  const toast = useToast();
  const saveTx = useSaveTransaction();
  const deleteTx = useDeleteTransaction();

  const initialType = (editing?.type as TransactionType) ?? defaultType;
  const [type, setType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState(
    editing ? sanitizeAmountInput(String(editing.amount)) : ''
  );
  const [amountError, setAmountError] = useState('');
  const [accountId, setAccountId] = useState(editing?.account_id ?? accounts[0]?.id ?? '');
  const [toAccountId, setToAccountId] = useState(
    editing?.to_account_id ?? accounts.find((a) => a.id !== (editing?.account_id ?? accounts[0]?.id))?.id ?? ''
  );
  const [categoryId, setCategoryId] = useState<string | null>(editing?.category_id ?? null);
  const [note, setNote] = useState(editing?.note ?? '');
  const [happenedAt, setHappenedAt] = useState<Date>(
    editing?.happened_at ? new Date(editing.happened_at) : new Date()
  );

  const availableCategories = categories.filter((cat) => cat.kind === type);
  const selectedCategoryId =
    type === 'transfer'
      ? null
      : availableCategories.some((c) => c.id === categoryId)
        ? categoryId
        : null;

  const accentColor =
    type === 'income' ? palette.income : type === 'expense' ? palette.expense : palette.transfer;

  async function handleSave() {
    if (accounts.length === 0) {
      Alert.alert('No account yet', 'Create an account first in the Accounts tab.');
      return;
    }

    const check = validateAmountInput(amount, {
      allowZero: false,
      required: true,
      label: 'Amount',
    });
    if (!check.valid || check.value === null) {
      setAmountError(check.valid ? 'Amount is required.' : check.error);
      return;
    }
    setAmountError('');
    const parsedAmount = check.value;

    if (!accountId) {
      Alert.alert('Account required', 'Select an account.');
      return;
    }

    if (type === 'transfer') {
      if (accounts.length < 2) {
        Alert.alert('Second account needed', 'Create at least 2 accounts to record a transfer.');
        return;
      }
      if (!toAccountId || toAccountId === accountId) {
        Alert.alert('Invalid transfer', 'Choose a different destination account.');
        return;
      }
    }

    try {
      await saveTx.mutateAsync({
        id: editing?.id,
        type,
        amount: parsedAmount,
        account_id: accountId,
        to_account_id: type === 'transfer' ? toAccountId : null,
        category_id: selectedCategoryId,
        note,
        happened_at: happenedAt.toISOString(),
      });
      toast.success(editing ? 'Transaction updated.' : `${type === 'income' ? 'Income' : type === 'transfer' ? 'Transfer' : 'Expense'} saved.`);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  function handleDelete() {
    if (!editing) return;
    Alert.alert('Delete transaction?', 'This will immediately update your account balance.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTx.mutateAsync(editing.id);
            toast.success('Transaction deleted.');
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
      <SegmentedControl<TransactionType>
        options={[
          { value: 'expense', label: 'Expense' },
          { value: 'income', label: 'Income' },
          { value: 'transfer', label: 'Transfer' },
        ]}
        value={type}
        onChange={setType}
      />

      <AmountInput
        value={amount}
        onChangeValue={(next) => {
          setAmount(next);
          if (amountError) setAmountError('');
        }}
        currency={currency}
        error={amountError}
        size="hero"
        accentColor={accentColor}
      />

      <View style={styles.section}>
        <Text style={[styles.label, { color: palette.textSecondary }]}>
          {type === 'transfer' ? 'From account' : 'Account'}
        </Text>
        <View style={styles.chipWrap}>
          {accounts.map((acc) => {
            const active = acc.id === accountId;
            return (
              <Pressable
                key={acc.id}
                onPress={() => setAccountId(acc.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? palette.accentSoft : palette.surfaceMuted,
                    borderColor: active ? palette.accent : palette.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? palette.accent : palette.text },
                  ]}>
                  {acc.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {type === 'transfer' ? (
        <View style={styles.section}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>To account</Text>
          <View style={styles.chipWrap}>
            {accounts
              .filter((acc) => acc.id !== accountId)
              .map((acc) => {
                const active = acc.id === toAccountId;
                return (
                  <Pressable
                    key={acc.id}
                    onPress={() => setToAccountId(acc.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? palette.transferSoft : palette.surfaceMuted,
                        borderColor: active ? palette.transfer : palette.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? palette.transfer : palette.text },
                      ]}>
                      {acc.name}
                    </Text>
                  </Pressable>
                );
              })}
          </View>
        </View>
      ) : (
        <View style={styles.section}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>
            Category (optional)
          </Text>
          {availableCategories.length === 0 ? (
            <Text style={[styles.helper, { color: palette.textSecondary }]}>
              No {type} categories yet — add some under Budgets.
            </Text>
          ) : (
            <View style={styles.chipWrap}>
              {availableCategories.map((cat) => {
                const active = selectedCategoryId === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setCategoryId(active ? null : cat.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? `${cat.color}22` : palette.surfaceMuted,
                        borderColor: active ? cat.color : palette.border,
                      },
                    ]}>
                    <Ionicons
                      name={cat.icon as keyof typeof Ionicons.glyphMap}
                      size={14}
                      color={active ? cat.color : palette.textSecondary}
                    />
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? cat.color : palette.text },
                      ]}>
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      )}

      <NativeDateField
        label="Date & time"
        mode="datetime"
        value={happenedAt}
        onChange={(next) => {
          if (next) setHappenedAt(next);
        }}
      />

      <AppInput
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="Lunch, bus fare, recharge"
      />

      <AppButton
        title={editing ? 'Save changes' : `Save ${type}`}
        onPress={handleSave}
        loading={saveTx.isPending}
      />

      {editing ? (
        <AppButton
          title="Delete transaction"
          variant="danger"
          onPress={handleDelete}
          loading={deleteTx.isPending}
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
  helper: {
    fontSize: 13,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
