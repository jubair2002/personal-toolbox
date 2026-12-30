import {
  addMonths,
  endOfMonth,
  format,
  isValid,
  isToday,
  isYesterday,
  parseISO,
  startOfMonth,
  subMonths,
} from 'date-fns';

function safeParseIso(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const parsed = parseISO(iso);
  return isValid(parsed) ? parsed : null;
}

export function monthBounds(date: Date) {
  const safe = isValid(date) ? date : new Date();
  return {
    start: startOfMonth(safe).toISOString(),
    end: endOfMonth(safe).toISOString(),
    label: format(safe, 'MMMM yyyy'),
    shortLabel: format(safe, 'MMM'),
    key: format(safe, 'yyyy-MM'),
  };
}

export function shiftMonth(date: Date, delta: number): Date {
  const safe = isValid(date) ? date : new Date();
  return delta >= 0 ? addMonths(safe, delta) : subMonths(safe, Math.abs(delta));
}

export function formatTxDateHeading(iso: string | null | undefined): string {
  const date = safeParseIso(iso);
  if (!date) return 'Unknown date';
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'EEE, d MMM yyyy');
}

export function formatTxTime(iso: string | null | undefined): string {
  const date = safeParseIso(iso);
  return date ? format(date, 'h:mm a') : '';
}

export function formatShortDate(iso: string | null | undefined): string {
  const date = safeParseIso(iso);
  return date ? format(date, 'd MMM, h:mm a') : '—';
}
