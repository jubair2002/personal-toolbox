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
import { FontFamily } from '@/constants/design';
import {
  useDeleteBill,
  useSaveBill,
  type Bill,
  type BillKind,
  type BillRepeat,
  type BillStatus,
} from '@/features/bills/hooks';
import { usePalette } from '@/hooks/use-palette';
import { sanitizeAmountInput, validateAmountInput } from '@/lib/money';
import { normalizeHttpUrl } from '@/lib/url';

const SUB_CATEGORIES = ['Streaming', 'Software', 'Cloud', 'Music', 'Fitness', 'News', 'Other'];

type BillModalProps = {
  visible: boolean;
  editing: Bill | null;
  currency: string;
  defaultKind?: BillKind;
  onClose: () => void;
};

export function BillModal({
  visible,
  editing,
  currency,
  defaultKind = 'bill',
  onClose,
}: BillModalProps) {
  const effectiveKind = (editing?.kind as BillKind) ?? defaultKind;
  const isSub = effectiveKind === 'subscription';

  return (
    <SheetModal
      visible={visible}
      title={
        editing
          ? isSub
            ? 'Edit subscription'
            : 'Edit bill'
          : isSub
            ? 'New subscription'
            : 'New bill'
      }
      onClose={onClose}>
      {visible ? (
        <BillForm
          key={editing?.id ?? `new-${effectiveKind}`}
          editing={editing}
          currency={currency}
          kind={effectiveKind}
          onClose={onClose}
        />
      ) : null}
    </SheetModal>
  );
}

function BillForm({
  editing,
  currency,
  kind,
  onClose,
}: {
  editing: Bill | null;
  currency: string;
  kind: BillKind;
  onClose: () => void;
}) {
  const palette = usePalette();
  const toast = useToast();
  const saveBill = useSaveBill();
  const deleteBill = useDeleteBill();
  const isSub = kind === 'subscription';

  const [name, setName] = useState(editing?.name ?? '');
  const [nameError, setNameError] = useState('');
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

  // Subscription / extended fields
  const [category, setCategory] = useState(editing?.category ?? '');
  const [foreignAmount, setForeignAmount] = useState(
    editing?.foreign_amount != null ? sanitizeAmountInput(String(editing.foreign_amount)) : ''
  );
  const [foreignAmountError, setForeignAmountError] = useState('');
  const [foreignCurrency, setForeignCurrency] = useState(editing?.foreign_currency ?? '');
  const [foreignCurrencyError, setForeignCurrencyError] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState(editing?.website_url ?? '');
  const [websiteError, setWebsiteError] = useState('');
  const [status, setStatus] = useState<BillStatus>((editing?.status as BillStatus) ?? 'active');
  const [cancelNote, setCancelNote] = useState(editing?.cancel_note ?? '');

  async function handleSave() {
    setNameError('');
    setAmountError('');
    setForeignAmountError('');
    setForeignCurrencyError('');
    setWebsiteError('');

    if (!name.trim()) {
      setNameError(isSub ? 'Enter a subscription name.' : 'Enter a bill name.');
      return;
    }

    const check = validateAmountInput(amount, {
      allowZero: false,
      required: true,
      label: `Amount (${currency})`,
    });
    if (!check.valid || check.value === null) {
      setAmountError(check.valid ? 'Amount is required.' : check.error);
      return;
    }
    const parsedAmount = check.value;

    let parsedForeignAmount: number | null = null;
    let parsedForeignCurrency: string | null = null;
    if (isSub && foreignAmount.trim()) {
      const fCheck = validateAmountInput(foreignAmount, {
        allowZero: false,
        required: false,
        label: 'Foreign price',
      });
      if (!fCheck.valid) {
        setForeignAmountError(fCheck.error);
        return;
      }
      parsedForeignAmount = fCheck.value;
      const code = foreignCurrency.trim().toUpperCase();
      if (parsedForeignAmount != null && code.length !== 3) {
        setForeignCurrencyError('Enter a 3-letter code (e.g. USD).');
        return;
      }
      parsedForeignCurrency = code || null;
    } else if (isSub && foreignCurrency.trim()) {
      const code = foreignCurrency.trim().toUpperCase();
      if (code.length !== 3) {
        setForeignCurrencyError('Enter a 3-letter code (e.g. USD).');
        return;
      }
      parsedForeignCurrency = code;
    }

    let normalizedWebsite = '';
    if (isSub && websiteUrl.trim()) {
      const normalized = normalizeHttpUrl(websiteUrl);
      if (!normalized) {
        setWebsiteError('Enter a valid http:// or https:// URL.');
        return;
      }
      normalizedWebsite = normalized;
    }

    try {
      const res = await saveBill.mutateAsync({
        id: editing?.id,
        kind,
        name,
        amount: parsedAmount,
        next_due_date: format(dueDate, 'yyyy-MM-dd'),
        repeat_rule: repeat,
        remind_days_before: remindDays,
        category: isSub ? category : '',
        foreign_amount: isSub ? parsedForeignAmount : null,
        foreign_currency: isSub ? parsedForeignCurrency : null,
        website_url: normalizedWebsite,
        status,
        cancel_note: isSub ? cancelNote : '',
      });
      const label = isSub ? 'Subscription' : 'Bill';
      toast.success(
        res.offline
          ? `${label} saved offline.`
          : editing
            ? `${label} updated.`
            : `${label} created.`
      );
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  function handleDelete() {
    if (!editing) return;
    const label = isSub ? 'subscription' : 'bill';
    Alert.alert(`Delete ${label}?`, `Remove "${editing.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const res = await deleteBill.mutateAsync(editing.id);
            toast.success(res.offline ? 'Deleted offline.' : `${isSub ? 'Subscription' : 'Bill'} deleted.`);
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
        label={isSub ? 'Subscription name' : 'Bill name'}
        value={name}
        onChangeText={(next) => {
          setName(next);
          if (nameError) setNameError('');
        }}
        error={nameError}
        placeholder={isSub ? 'Netflix, Spotify, iCloud' : 'Internet, Electricity, Rent'}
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

      {isSub ? (
        <View style={styles.foreignRow}>
          <View style={styles.foreignAmt}>
            <AmountInput
              label="Foreign price (optional)"
              value={foreignAmount}
              onChangeValue={(next) => {
                setForeignAmount(next);
                if (foreignAmountError) setForeignAmountError('');
              }}
              currency={foreignCurrency.trim().toUpperCase() || 'USD'}
              error={foreignAmountError}
              placeholder="9.99"
            />
          </View>
          <View style={styles.foreignCode}>
            <AppInput
              label="Currency"
              value={foreignCurrency}
              onChangeText={(next) => {
                setForeignCurrency(next);
                if (foreignCurrencyError) setForeignCurrencyError('');
              }}
              error={foreignCurrencyError}
              placeholder="USD"
              autoCapitalize="characters"
              maxLength={3}
            />
          </View>
        </View>
      ) : null}

      <NativeDateField
        label={isSub ? 'Next renewal date' : 'Next due date'}
        mode="date"
        value={dueDate}
        onChange={(next) => {
          if (next) setDueDate(next);
        }}
      />

      <View style={styles.section}>
        <Text style={[styles.label, { color: palette.textSecondary }]}>Billing cycle</Text>
        <View style={styles.chipRow}>
          {(
            [
              { value: 'weekly', label: 'Weekly' },
              { value: 'monthly', label: 'Monthly' },
              { value: 'quarterly', label: 'Quarterly' },
              { value: 'yearly', label: 'Yearly' },
              ...(isSub ? [] : [{ value: 'none', label: 'Once' } as const]),
            ] as const
          ).map((opt) => {
            const active = repeat === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setRepeat(opt.value)}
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
                    { color: active ? palette.onAccent : palette.text },
                  ]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {isSub ? (
        <View style={styles.section}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>Category</Text>
          <View style={styles.chipRow}>
            {SUB_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => setCategory(active ? '' : cat)}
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
                    {cat}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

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
                    { color: active ? palette.onAccent : palette.text },
                  ]}>
                  {days === 0 ? 'Same day' : `${days}d before`}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {isSub ? (
        <>
          <AppInput
            label="Website (optional)"
            value={websiteUrl}
            onChangeText={(next) => {
              setWebsiteUrl(next);
              if (websiteError) setWebsiteError('');
            }}
            error={websiteError}
            placeholder="https://example.com"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />

          <AppInput
            label="How to cancel (optional note)"
            value={cancelNote}
            onChangeText={setCancelNote}
            placeholder="Account settings → Billing → Cancel plan"
            multiline
            numberOfLines={2}
            style={styles.noteInput}
            textAlignVertical="top"
          />

          <View style={styles.section}>
            <Text style={[styles.label, { color: palette.textSecondary }]}>Status</Text>
            <SegmentedControl<BillStatus>
              options={[
                { value: 'active', label: 'Active' },
                { value: 'paused', label: 'Paused' },
                { value: 'cancelled', label: 'Cancelled' },
              ]}
              value={status}
              onChange={setStatus}
            />
          </View>
        </>
      ) : null}

      <AppButton
        title={
          editing
            ? isSub
              ? 'Save subscription'
              : 'Save bill'
            : isSub
              ? 'Add subscription'
              : 'Create bill'
        }
        onPress={handleSave}
        loading={saveBill.isPending}
      />

      {editing ? (
        <AppButton
          title={isSub ? 'Delete subscription' : 'Delete bill'}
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
  label: { fontSize: 13, fontFamily: FontFamily.semibold },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  chipText: { fontSize: 12, fontFamily: FontFamily.semibold },
  foreignRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  foreignAmt: { flex: 1.5 },
  foreignCode: { flex: 1 },
  noteInput: {
    minHeight: 72,
    paddingTop: 10,
    paddingBottom: 10,
  },
});
