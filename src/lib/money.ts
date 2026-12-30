const CURRENCY_SYMBOLS: Record<string, string> = {
  BDT: '৳',
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
};

const MAX_WHOLE_DIGITS = 12;
const MAX_DECIMAL_DIGITS = 2;

export function currencySymbol(code = 'BDT'): string {
  return CURRENCY_SYMBOLS[code.toUpperCase()] ?? `${code.toUpperCase()} `;
}

export function formatMoney(amount: number | string | null | undefined, currency = 'BDT'): string {
  const num = Number(amount ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  const abs = Math.abs(safe);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const sym = currencySymbol(currency);
  return `${safe < 0 ? '-' : ''}${sym}${formatted}`;
}

export function formatCompactMoney(amount: number | string | null | undefined, currency = 'BDT'): string {
  const num = Number(amount ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  const sym = currencySymbol(currency);
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}${sym}${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}${sym}${(abs / 1_000).toFixed(1)}k`;
  return `${sign}${sym}${abs.toFixed(0)}`;
}

/**
 * Sanitizes user input while typing or pasting:
 * - strips commas, spaces, currency symbols, and non-numeric characters
 * - allows at most one decimal point
 * - limits to 12 whole digits and 2 decimal places (matches numeric(14,2))
 * - preserves partial states like "" or "12." or ".5" as strings
 */
export function sanitizeAmountInput(raw: string): string {
  if (!raw) return '';
  const cleaned = raw.replace(/[^0-9.]/g, '');
  if (!cleaned) return '';

  const firstDot = cleaned.indexOf('.');
  if (firstDot === -1) {
    return cleaned.slice(0, MAX_WHOLE_DIGITS);
  }

  const whole = cleaned.slice(0, firstDot).slice(0, MAX_WHOLE_DIGITS);
  const rest = cleaned.slice(firstDot + 1).replace(/\./g, '').slice(0, MAX_DECIMAL_DIGITS);
  return `${whole}.${rest}`;
}

export type AmountValidationResult =
  | { valid: true; value: number | null }
  | { valid: false; error: string };

/**
 * Converts a sanitized amount string into a validated number ONLY on save.
 */
export function validateAmountInput(
  raw: string,
  options: { allowZero?: boolean; required?: boolean; label?: string } = {}
): AmountValidationResult {
  const { allowZero = false, required = true, label = 'Amount' } = options;
  const sanitized = sanitizeAmountInput(raw);

  if (!sanitized || sanitized === '.') {
    if (!required) return { valid: true, value: null };
    return { valid: false, error: `${label} is required.` };
  }

  const parsed = Number(sanitized);
  if (!Number.isFinite(parsed)) {
    return { valid: false, error: `Enter a valid ${label.toLowerCase()}.` };
  }

  if (parsed < 0) {
    return { valid: false, error: `${label} cannot be negative.` };
  }

  if (!allowZero && parsed === 0) {
    return { valid: false, error: `${label} must be greater than 0.` };
  }

  const rounded = Math.round(parsed * 100) / 100;
  if (rounded > 999_999_999_999.99) {
    return { valid: false, error: `${label} is too large (max 12 digits).` };
  }

  return { valid: true, value: rounded };
}

export function parseMoneyInput(value: string): number {
  const result = validateAmountInput(value, { allowZero: true, required: true });
  return result.valid && result.value !== null ? result.value : NaN;
}
