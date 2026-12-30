import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountInput } from '@/components/ui/amount-input';
import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SheetModal } from '@/components/ui/sheet-modal';
import { useToast } from '@/components/ui/toast';
import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  type CategoryKind,
} from '@/features/expenses/constants';
import { useDeleteCategory, useSaveCategory, type Category } from '@/features/expenses/hooks';
import { usePalette } from '@/hooks/use-palette';
import { sanitizeAmountInput, validateAmountInput } from '@/lib/money';

type CategoryModalProps = {
  visible: boolean;
  editing: Category | null;
  defaultKind?: CategoryKind;
  currency: string;
  onClose: () => void;
};

export function CategoryModal({
  visible,
  editing,
  defaultKind = 'expense',
  currency,
  onClose,
}: CategoryModalProps) {
  return (
    <SheetModal
      visible={visible}
      title={editing ? 'Edit category' : 'New category'}
      onClose={onClose}>
      {visible ? (
        <CategoryForm
          key={editing?.id ?? `new-${defaultKind}`}
          editing={editing}
          defaultKind={defaultKind}
          currency={currency}
          onClose={onClose}
        />
      ) : null}
    </SheetModal>
  );
}

function CategoryForm({
  editing,
  defaultKind,
  currency,
  onClose,
}: {
  editing: Category | null;
  defaultKind: CategoryKind;
  currency: string;
  onClose: () => void;
}) {
  const palette = usePalette();
  const toast = useToast();
  const saveCategory = useSaveCategory();
  const deleteCategory = useDeleteCategory();

  const [name, setName] = useState(editing?.name ?? '');
  const [kind, setKind] = useState<CategoryKind>((editing?.kind as CategoryKind) ?? defaultKind);
  const [icon, setIcon] = useState<string>(editing?.icon ?? 'pricetag-outline');
  const [color, setColor] = useState<string>(editing?.color ?? CATEGORY_COLORS[0]);
  const [budget, setBudget] = useState(
    editing?.monthly_budget != null ? sanitizeAmountInput(String(editing.monthly_budget)) : ''
  );
  const [budgetError, setBudgetError] = useState('');

  async function handleSave() {
    if (!name.trim()) {
      Alert.alert('Name required', 'Enter a category name.');
      return;
    }

    let parsedBudget: number | null = null;
    if (kind === 'expense') {
      const check = validateAmountInput(budget, {
        allowZero: true,
        required: false,
        label: 'Monthly budget',
      });
      if (!check.valid) {
        setBudgetError(check.error);
        return;
      }
      setBudgetError('');
      parsedBudget = check.value;
    }

    try {
      await saveCategory.mutateAsync({
        id: editing?.id,
        name,
        kind,
        icon,
        color,
        monthly_budget: parsedBudget,
      });
      toast.success(editing ? 'Category updated.' : 'Category created.');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save.');
    }
  }

  function handleDelete() {
    if (!editing) return;
    Alert.alert(
      'Delete category?',
      `Existing transactions under "${editing.name}" will remain uncategorized.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCategory.mutateAsync(editing.id);
              toast.success('Category deleted.');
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
      <SegmentedControl<CategoryKind>
        options={[
          { value: 'expense', label: 'Expense' },
          { value: 'income', label: 'Income' },
        ]}
        value={kind}
        onChange={setKind}
      />

      <AppInput
        label="Category name"
        value={name}
        onChangeText={setName}
        placeholder="Food, Transport, Salary"
        autoCapitalize="words"
      />

      {kind === 'expense' ? (
        <AmountInput
          label={`Monthly budget (${currency}, optional)`}
          value={budget}
          onChangeValue={(next) => {
            setBudget(next);
            if (budgetError) setBudgetError('');
          }}
          currency={currency}
          placeholder="5000"
          error={budgetError}
        />
      ) : null}

      <View style={styles.section}>
        <Text style={[styles.label, { color: palette.textSecondary }]}>Color</Text>
        <View style={styles.colorRow}>
          {CATEGORY_COLORS.map((swatch) => (
            <Pressable
              key={swatch}
              onPress={() => setColor(swatch)}
              style={[
                styles.swatch,
                { backgroundColor: swatch },
                color === swatch && styles.swatchActive,
              ]}>
              {color === swatch ? <Ionicons name="checkmark" size={16} color="#FFFFFF" /> : null}
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.label, { color: palette.textSecondary }]}>Icon</Text>
        <View style={styles.iconGrid}>
          {CATEGORY_ICONS.map((iconName) => {
            const active = icon === iconName;
            return (
              <Pressable
                key={iconName}
                onPress={() => setIcon(iconName)}
                style={[
                  styles.iconTile,
                  {
                    backgroundColor: active ? `${color}22` : palette.surfaceMuted,
                    borderColor: active ? color : palette.border,
                  },
                ]}>
                <Ionicons
                  name={iconName}
                  size={20}
                  color={active ? color : palette.textSecondary}
                />
              </Pressable>
            );
          })}
        </View>
      </View>

      <AppButton
        title={editing ? 'Save changes' : 'Create category'}
        onPress={handleSave}
        loading={saveCategory.isPending}
      />

      {editing ? (
        <AppButton
          title="Delete category"
          variant="danger"
          onPress={handleDelete}
          loading={deleteCategory.isPending}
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
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchActive: {
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
