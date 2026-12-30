import { format, parseISO } from 'date-fns';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountInput } from '@/components/ui/amount-input';
import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { NativeDateField } from '@/components/ui/native-date-field';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SheetModal } from '@/components/ui/sheet-modal';
import { useToast } from '@/components/ui/toast';
import type { AccountBalance } from '@/features/expenses/hooks';
import {
  useDeleteLoan,
  useRecordLoanPayment,
  useSaveLoan,
  type LoanBalance,
  type LoanDirection,
} from '@/features/loans/hooks';
import { usePalette } from '@/hooks/use-palette';
import { formatMoney, sanitizeAmountInput, validateAmountInput } from '@/lib/money';

type LoanModalProps = {
  visible: boolean;
  editing: LoanBalance | null;
  currency: string;
  onClose: () => void;
};

export function LoanModal({ visible, editing, currency, onClose }: LoanModalProps) {
  return (
    <SheetModal
      visible={visible}
      title={editing ? 'Edit loan' : 'New loan'}
      onClose={onClose}>
      {visible ? (
        <LoanForm
          key={editing?.id ?? 'new'}
          editing={editing}
          currency={currency}
          onClose={onClose}
        />
      ) : null}
    </SheetModal>
  );
}

function LoanForm({
  editing,
  currency,
  onClose,
}: {
  editing: LoanBalance | null;
  currency: string;
  onClose: () => void;
}) {
  const toast = useToast();
  const saveLoan = useSaveLoan();
  const deleteLoan = useDeleteLoan();

  const [person, setPerson] = useState(editing?.person ?? '');
  const [direction, setDirection] = useState<LoanDirection>(editing?.direction ?? 'lent');
  const [amount, setAmount] = useState(
    editing ? sanitizeAmountInput(String(editing.amount)) : ''
  );
  const [amountError, setAmountError] = useState('');
  const [loanDate, setLoanDate] = useState<Date>(
    editing?.loan_date ? parseISO(editing.loan_date) : new Date()
  );
  const [dueDate, setDueDate] = useState<Date | null>(
    editing?.due_date ? parseISO(editing.due_date) : null
  );
  const [note, setNote] = useState(editing?.note ?? '');

  async function handleSave() {
    if (!person.trim()) {
      Alert.alert('Person required', 'Enter the name of the person.');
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
    const parsed = check.value;

    try {
      await saveLoan.mutateAsync({
        id: editing?.id,
        person,
        direction,
        amount: parsed,
        loan_date: format(loanDate, 'yyyy-MM-dd'),
        due_date: dueDate ? format(dueDate, 'yyyy-MM-dd') : null,
        note,
      });
      toast.success(editing ? 'Loan updated.' : 'Loan saved.');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  function handleDelete() {
    if (!editing) return;
    Alert.alert('Delete loan?', `Remove loan record for "${editing.person}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteLoan.mutateAsync(editing.id);
            toast.success('Loan deleted.');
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
      <SegmentedControl<LoanDirection>
        options={[
          { value: 'lent', label: 'I lent' },
          { value: 'borrowed', label: 'I borrowed' },
        ]}
        value={direction}
        onChange={setDirection}
      />
      <AppInput
        label="Person"
        value={person}
        onChangeText={setPerson}
        placeholder="Person name"
        autoCapitalize="words"
      />
      <AmountInput
        label={`Amount (${currency})`}
        value={amount}
        onChangeValue={(next) => {
          setAmount(next);
          if (amountError) setAmountError('');
        }}
        currency={currency}
        error={amountError}
      />
      <NativeDateField
        label="Loan date"
        mode="date"
        value={loanDate}
        onChange={(next) => {
          if (next) setLoanDate(next);
        }}
      />
      <NativeDateField
        label="Due date (optional)"
        mode="date"
        value={dueDate}
        onChange={setDueDate}
        clearable
      />
      <AppInput label="Note (optional)" value={note} onChangeText={setNote} placeholder="Reason" />
      <AppButton
        title={editing ? 'Save changes' : 'Save loan'}
        onPress={handleSave}
        loading={saveLoan.isPending}
      />
      {editing ? (
        <AppButton
          title="Delete loan"
          variant="danger"
          onPress={handleDelete}
          loading={deleteLoan.isPending}
        />
      ) : null}
    </>
  );
}

export function LoanPaymentModal({
  visible,
  loan,
  accounts,
  currency,
  onClose,
}: {
  visible: boolean;
  loan: LoanBalance | null;
  accounts: AccountBalance[];
  currency: string;
  onClose: () => void;
}) {
  return (
    <SheetModal
      visible={visible}
      title={loan ? `Record payment (${loan.person})` : 'Record payment'}
      onClose={onClose}>
      {visible && loan ? (
        <PaymentForm
          key={loan.id}
          loan={loan}
          accounts={accounts}
          currency={currency}
          onClose={onClose}
        />
      ) : null}
    </SheetModal>
  );
}

function PaymentForm({
  loan,
  accounts,
  currency,
  onClose,
}: {
  loan: LoanBalance;
  accounts: AccountBalance[];
  currency: string;
  onClose: () => void;
}) {
  const palette = usePalette();
  const toast = useToast();
  const recordPayment = useRecordLoanPayment();

  const [amount, setAmount] = useState(sanitizeAmountInput(String(loan.remaining_amount)));
  const [amountError, setAmountError] = useState('');
  const [accountId, setAccountId] = useState<string | null>(accounts[0]?.id ?? null);

  async function handleSave() {
    const check = validateAmountInput(amount, {
      allowZero: false,
      required: true,
      label: 'Payment amount',
    });
    if (!check.valid || check.value === null) {
      setAmountError(check.valid ? 'Payment amount is required.' : check.error);
      return;
    }
    setAmountError('');
    const parsed = check.value;

    try {
      await recordPayment.mutateAsync({
        loanId: loan.id,
        accountId,
        amount: parsed,
      });
      toast.success('Loan payment recorded.');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  return (
    <>
      <Text style={{ color: palette.textSecondary, fontSize: 13 }}>
        Remaining balance: {formatMoney(loan.remaining_amount, currency)}
      </Text>
      <AmountInput
        label={`Payment amount (${currency})`}
        value={amount}
        onChangeValue={(next) => {
          setAmount(next);
          if (amountError) setAmountError('');
        }}
        currency={currency}
        error={amountError}
      />
      {accounts.length > 0 ? (
        <View style={styles.section}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>
            Account (updates balance)
          </Text>
          <View style={styles.chipWrap}>
            {accounts.map((acc) => {
              const active = accountId === acc.id;
              return (
                <Pressable
                  key={acc.id}
                  onPress={() => setAccountId(active ? null : acc.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? palette.accent : palette.surfaceMuted,
                      borderColor: active ? palette.accent : palette.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? '#FFFFFF' : palette.text },
                    ]}>
                    {acc.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
      <AppButton title="Save payment" onPress={handleSave} loading={recordPayment.isPending} />
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: 7 },
  label: { fontSize: 12, fontWeight: '600' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  chipText: { fontSize: 13, fontWeight: '600' },
});
