import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { supabase } from '@/lib/supabase';

export async function exportUserDataAsJson(): Promise<void> {
  const [
    profiles,
    accounts,
    categories,
    transactions,
    tasks,
    bills,
    notes,
    loans,
    loanPayments,
    habits,
    habitLogs,
    documents,
    monitors,
    incidents,
    links,
  ] = await Promise.all([
    supabase.from('profiles').select('*'),
    supabase.from('accounts').select('*'),
    supabase.from('categories').select('*'),
    supabase.from('transactions').select('*'),
    supabase.from('tasks').select('*'),
    supabase.from('bills').select('*'),
    supabase.from('notes').select('*'),
    supabase.from('loans').select('*'),
    supabase.from('loan_payments').select('*'),
    supabase.from('habits').select('*'),
    supabase.from('habit_logs').select('*'),
    supabase.from('documents').select('*'),
    supabase.from('monitors').select('*'),
    supabase.from('incidents').select('*'),
    supabase.from('links').select('*'),
  ]);

  const payload = {
    exported_at: new Date().toISOString(),
    profiles: profiles.data ?? [],
    accounts: accounts.data ?? [],
    categories: categories.data ?? [],
    transactions: transactions.data ?? [],
    tasks: tasks.data ?? [],
    bills: bills.data ?? [],
    notes: notes.data ?? [],
    loans: loans.data ?? [],
    loan_payments: loanPayments.data ?? [],
    habits: habits.data ?? [],
    habit_logs: habitLogs.data ?? [],
    documents: documents.data ?? [],
    monitors: monitors.data ?? [],
    incidents: incidents.data ?? [],
    links: links.data ?? [],
  };

  const stamp = new Date().toISOString().slice(0, 10);
  const file = new File(Paths.cache, `personal-toolbox-export-${stamp}.json`);
  file.write(JSON.stringify(payload, null, 2));

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Export Personal Toolbox Backup',
    });
  } else {
    throw new Error('Sharing is not available on this device.');
  }
}
