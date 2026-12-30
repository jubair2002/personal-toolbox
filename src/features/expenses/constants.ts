import type Ionicons from '@expo/vector-icons/Ionicons';

export type AccountType = 'cash' | 'bank' | 'mobile_wallet' | 'card' | 'savings';
export type CategoryKind = 'income' | 'expense';
export type TransactionType = 'income' | 'expense' | 'transfer';

export const ACCOUNT_TYPES: {
  value: AccountType;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { value: 'cash', label: 'Cash', icon: 'cash-outline' },
  { value: 'mobile_wallet', label: 'Mobile Wallet', icon: 'phone-portrait-outline' },
  { value: 'bank', label: 'Bank', icon: 'business-outline' },
  { value: 'card', label: 'Card', icon: 'card-outline' },
  { value: 'savings', label: 'Savings', icon: 'shield-checkmark-outline' },
];

export function accountTypeMeta(type: string) {
  return ACCOUNT_TYPES.find((item) => item.value === type) ?? ACCOUNT_TYPES[0];
}

export const CATEGORY_ICONS: (keyof typeof Ionicons.glyphMap)[] = [
  'fast-food-outline',
  'car-outline',
  'cart-outline',
  'flash-outline',
  'bag-handle-outline',
  'medkit-outline',
  'school-outline',
  'home-outline',
  'phone-portrait-outline',
  'gift-outline',
  'airplane-outline',
  'game-controller-outline',
  'briefcase-outline',
  'laptop-outline',
  'trending-up-outline',
  'pricetag-outline',
];

export const CATEGORY_COLORS = [
  '#2F6BFF',
  '#22C55E',
  '#F43F5E',
  '#F59E0B',
  '#64748B',
  '#06B6D4',
  '#8B5CF6',
  '#EC4899',
];

export const STARTER_ACCOUNTS: { name: string; type: AccountType; opening_balance: number }[] = [
  { name: 'Cash Wallet', type: 'cash', opening_balance: 0 },
  { name: 'bKash / Nagad', type: 'mobile_wallet', opening_balance: 0 },
  { name: 'Bank Account', type: 'bank', opening_balance: 0 },
];

export const STARTER_CATEGORIES: {
  name: string;
  kind: CategoryKind;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  monthly_budget: number | null;
}[] = [
  { name: 'Food & Dining', kind: 'expense', icon: 'fast-food-outline', color: '#F59E0B', monthly_budget: 6000 },
  { name: 'Groceries', kind: 'expense', icon: 'cart-outline', color: '#22C55E', monthly_budget: 5000 },
  { name: 'Transport', kind: 'expense', icon: 'car-outline', color: '#2F6BFF', monthly_budget: 3000 },
  { name: 'Bills & Recharge', kind: 'expense', icon: 'flash-outline', color: '#06B6D4', monthly_budget: 3500 },
  { name: 'Shopping', kind: 'expense', icon: 'bag-handle-outline', color: '#F43F5E', monthly_budget: 3000 },
  { name: 'Health', kind: 'expense', icon: 'medkit-outline', color: '#64748B', monthly_budget: 2000 },
  { name: 'Salary', kind: 'income', icon: 'briefcase-outline', color: '#22C55E', monthly_budget: null },
  { name: 'Freelance', kind: 'income', icon: 'laptop-outline', color: '#2F6BFF', monthly_budget: null },
  { name: 'Other Income', kind: 'income', icon: 'trending-up-outline', color: '#64748B', monthly_budget: null },
];
