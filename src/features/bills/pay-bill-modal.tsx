import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountInput } from '@/components/ui/amount-input';
import { AppButton } from '@/components/ui/app-button';
import { SheetModal } from '@/components/ui/sheet-modal';
import { useToast } from '@/components/ui/toast';
import { usePayBill, type Bill } from '@/features/bills/hooks';
import type { AccountBalance, Category } from '@/features/expenses/hooks';
import { usePalette } from '@/hooks/use-palette';
import { formatMoney, sanitizeAmountInput, validateAmountInput } from '@/lib/money';

type PayBillModalProps = {
  visible: boolean;
  bill: Bill | null;
  accounts: AccountBalance[];
  categories: Category[];
  currency: string;
  onClose: () => void;
};

export function PayBillModal({
  visible,
  bill,
  accounts,
  categories,
  currency,
  onClose,
}: PayBillModalProps) {
  return (
    <SheetModal
      visible={visible}
      title={
        bill
          ? bill.kind === 'subscription'
            ? `Mark paid: ${bill.name}`
            : `Pay ${bill.name}`
          : 'Pay bill'
      }
      onClose={onClose}>
      {visible && bill ? (
        <PayBillForm
          key={bill.id}
          bill={bill}
          accounts={accounts}
          categories={categories}
          currency={currency}
          onClose={onClose}
        />
      ) : null}
    </SheetModal>
  );
}

function PayBillForm({
  bill,
  accounts,
  categories,
  currency,
  onClose,
}: {
  bill: Bill;
  accounts: AccountBalance[];
  categories: Category[];
  currency: string;
  onClose: () => void;
}) {
  const palette = usePalette();
  const toast = useToast();
  const payBill = usePayBill();

  const expenseCategories = categories.filter((c) => c.kind === 'expense');
  const defaultBillCat =
    expenseCategories.find((c) => c.name.toLowerCase().includes('bill'))?.id ?? null;

  const [amount, setAmount] = useState(sanitizeAmountInput(String(bill.amount)));
  const [amountError, setAmountError] = useState('');
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [categoryId, setCategoryId] = useState<string | null>(defaultBillCat);

  async function handleConfirm() {
    if (!accountId) {
      Alert.alert('Account required', 'Create or select an account first in Money.');
      return;
    }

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
      await payBill.mutateAsync({
        billId: bill.id,
        accountId,
        categoryId,
        amount: parsed,
      });
      toast.success(`Paid ${formatMoney(parsed, currency)}.`);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Payment failed.');
    }
  }

  return (
    <>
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

      <View style={styles.section}>
        <Text style={[styles.label, { color: palette.textSecondary }]}>Pay from account</Text>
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

      {expenseCategories.length > 0 ? (
        <View style={styles.section}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>Category (optional)</Text>
          <View style={styles.chipWrap}>
            {expenseCategories.map((cat) => {
              const active = cat.id === categoryId;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategoryId(active ? null : cat.id)}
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
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <AppButton
        title="Confirm payment"
        onPress={handleConfirm}
        loading={payBill.isPending}
      />
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: 7 },
  label: { fontSize: 13, fontWeight: '600' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  chipText: { fontSize: 13, fontWeight: '600' },
});
