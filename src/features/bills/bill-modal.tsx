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
import {
  useDeleteBill,
  useSaveBill,
  type Bill,
  type BillRepeat,
} from '@/features/bills/hooks';
import { usePalette } from '@/hooks/use-palette';
import { sanitizeAmountInput, validateAmountInput } from '@/lib/money';

type BillModalProps = {
  visible: boolean;
  editing: Bill | null;
  currency: string;
  onClose: () => void;
};

export function BillModal({ visible, editing, currency, onClose }: BillModalProps) {
  return (
    <SheetModal
      visible={visible}
      title={editing ? 'Edit bill' : 'New bill'}
      onClose={onClose}>
      {visible ? (
        <BillForm
          key={editing?.id ?? 'new'}
          editing={editing}
          currency={currency}
          onClose={onClose}
        />
      ) : null}
    </SheetModal>
  );
}

function BillForm({
  editing,
  currency,
  onClose,
}: {
  editing: Bill | null;
  currency: string;
  onClose: () => void;
}) {
  const palette = usePalette();
  const toast = useToast();
  const saveBill = useSaveBill();
  const deleteBill = useDeleteBill();

  const [name, setName] = useState(editing?.name ?? '');
  const [amount, setAmount] = useState(
    editing ? sanitizeAmountInput(String(editing.amount)) : ''
  );
  const [amountError, setAmountError] = useState('');
  const [dueDate, setDueDate] = useState<Date>(
    editing?.next_due_date ? parseISO(editing.next_due_date) : new Date()
  );
  const [repeat, setRepeat] = useState<BillRepeat>(
    (editing?.repeat_rule as BillRepeat) ?? 'monthly'
  );
  const [remindDays, setRemindDays] = useState(editing?.remind_days_before ?? 3);

  async function handleSave() {
    if (!name.trim()) {
      Alert.alert('Name required', 'Enter a bill name such as Internet or Rent.');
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

    try {
      await saveBill.mutateAsync({
        id: editing?.id,
        name,
        amount: parsedAmount,
        next_due_date: format(dueDate, 'yyyy-MM-dd'),
        repeat_rule: repeat,
        remind_days_before: remindDays,
      });
      toast.success(editing ? 'Bill updated.' : 'Bill created.');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  function handleDelete() {
    if (!editing) return;
    Alert.alert('Delete bill?', `Remove "${editing.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteBill.mutateAsync(editing.id);
            toast.success('Bill deleted.');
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
        label="Bill name"
        value={name}
        onChangeText={setName}
        placeholder="Internet, Electricity, Rent"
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
        label="Next due date"
        mode="date"
        value={dueDate}
        onChange={(next) => {
          if (next) setDueDate(next);
        }}
      />

      <View style={styles.section}>
        <Text style={[styles.label, { color: palette.textSecondary }]}>Repeat cycle</Text>
        <SegmentedControl<BillRepeat>
          options={[
            { value: 'monthly', label: 'Monthly' },
            { value: 'quarterly', label: 'Quarterly' },
            { value: 'yearly', label: 'Yearly' },
            { value: 'none', label: 'Once' },
          ]}
          value={repeat}
          onChange={setRepeat}
        />
      </View>

      <View style={styles.section}>
        <Text style={[styles.label, { color: palette.textSecondary }]}>Remind before</Text>
        <View style={styles.chipRow}>
          {[0, 1, 3, 7].map((days) => {
            const active = remindDays === days;
            return (
              <Pressable
                key={days}
                onPress={() => setRemindDays(days)}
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
                  {days === 0 ? 'Same day' : `${days}d before`}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <AppButton
        title={editing ? 'Save bill' : 'Create bill'}
        onPress={handleSave}
        loading={saveBill.isPending}
      />

      {editing ? (
        <AppButton
          title="Delete bill"
          variant="danger"
          onPress={handleDelete}
          loading={deleteBill.isPending}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: 7 },
  label: { fontSize: 13, fontWeight: '600' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  chipText: { fontSize: 12, fontWeight: '600' },
});
