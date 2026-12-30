import { subDays } from 'date-fns';
import { isRunningInExpoGo } from 'expo';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { formatMoney } from '@/lib/money';
import type { Database } from '@/types/database';

type TaskRow = Database['public']['Tables']['tasks']['Row'];
type BillRow = Database['public']['Tables']['bills']['Row'];
type HabitRow = Database['public']['Tables']['habits']['Row'];
type DocumentRow = Database['public']['Tables']['documents']['Row'];

const CHANNEL_ID = 'toolbox-reminders';
let androidChannelReady = false;
let androidChannelAttempted = false;

// Show local alerts when the app is in foreground as well.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function ensureAndroidChannel(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  // Expo Go SDK 58 Android throws an NPE inside setNotificationChannelAsync;
  // skip custom channel creation inside Expo Go and use the default channel.
  if (isRunningInExpoGo()) return false;
  if (androidChannelReady) return true;
  if (androidChannelAttempted) return false;

  androidChannelAttempted = true;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Reminders',
      importance: AndroidImportance.HIGH,
      sound: 'default',
    });
    androidChannelReady = true;
    return true;
  } catch (err) {
    // Expo Go SDK 58 on certain Android builds throws an NPE in
    // ExpoNotificationChannelManager.setNotificationChannelAsync; fall back
    // to the OS/Expo Go default channel instead of crashing the app.
    console.warn('Notification channel setup skipped:', err);
    return false;
  }
}

function channelField(useCustomChannel: boolean) {
  return Platform.OS === 'android' && useCustomChannel ? { channelId: CHANNEL_ID } : {};
}

export async function ensureNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  const current = await Notifications.getPermissionsAsync();
  let granted = current.granted;
  if (!granted) {
    const requested = await Notifications.requestPermissionsAsync();
    granted = requested.granted;
  }

  if (granted && Platform.OS === 'android') {
    await ensureAndroidChannel();
  }

  return granted;
}

export async function cancelAllReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Ignore errors when clearing local reminders.
  }
}

export async function sendTestReminder(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const granted = await ensureNotificationPermissions();
  if (!granted) return false;

  const ch = channelField(androidChannelReady);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Personal Toolbox',
      body: 'Background reminder test arrived successfully.',
      sound: 'default',
      ...ch,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      ...ch,
    },
  });
  return true;
}

export async function rescheduleLocalReminders(
  tasks: TaskRow[],
  bills: BillRow[],
  currency = 'BDT',
  habits: HabitRow[] = [],
  documents: DocumentRow[] = []
): Promise<number> {
  if (Platform.OS === 'web') return 0;

  const granted = await ensureNotificationPermissions();
  if (!granted) return 0;

  const ch = channelField(androidChannelReady);
  await cancelAllReminders();

  const now = Date.now();
  let scheduled = 0;

  // 1. Task reminders
  for (const task of tasks) {
    if (task.done_at || !task.due_at) continue;
    const due = new Date(task.due_at);
    if (due.getTime() <= now + 5_000) continue;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Task due',
        body: task.title,
        sound: 'default',
        ...ch,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: due,
        ...ch,
      },
    });
    scheduled += 1;
  }

  // 2. Bill & subscription reminders (active only, single query so no duplicates)
  for (const bill of bills) {
    if (bill.status !== 'active') continue;
    const dueDate = new Date(`${bill.next_due_date}T09:00:00`);
    const remindAt = subDays(dueDate, bill.remind_days_before);
    const target = remindAt.getTime() > now + 5_000 ? remindAt : dueDate;
    if (target.getTime() <= now + 5_000) continue;

    const label =
      bill.remind_days_before > 0 && target.getTime() === remindAt.getTime()
        ? `Due in ${bill.remind_days_before} day${bill.remind_days_before === 1 ? '' : 's'}`
        : 'Due today';

    const titlePrefix = bill.kind === 'subscription' ? 'Subscription renewal' : 'Bill reminder';

    await Notifications.scheduleNotificationAsync({
      content: {
        title: `${titlePrefix}: ${bill.name}`,
        body: `${formatMoney(bill.amount, currency)} — ${label}`,
        sound: 'default',
        ...ch,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: target,
        ...ch,
      },
    });
    scheduled += 1;
  }

  // 3. Habit reminders (weekly per configured day of week)
  for (const habit of habits) {
    if (!habit.reminder_time || !/^\d{2}:\d{2}$/.test(habit.reminder_time)) continue;
    const [hour, minute] = habit.reminder_time.split(':').map(Number);
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) continue;

    for (const jsDay of habit.days_of_week ?? []) {
      if (jsDay < 0 || jsDay > 6) continue;
      // Expo weekday is 1 (Sunday) .. 7 (Saturday)
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Habit reminder',
          body: habit.name,
          sound: 'default',
          ...ch,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday: jsDay + 1,
          hour,
          minute,
          ...ch,
        },
      });
      scheduled += 1;
    }
  }

  // 4. Document expiry reminders (7 days before & expiry morning)
  for (const doc of documents) {
    if (!doc.expiry_date) continue;
    const expiryDate = new Date(`${doc.expiry_date}T09:00:00`);
    const weekBefore = subDays(expiryDate, 7);

    if (weekBefore.getTime() > now + 5_000) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `Document expiring soon: ${doc.title}`,
          body: `Expires in 7 days (${doc.expiry_date})`,
          sound: 'default',
          ...ch,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: weekBefore,
          ...ch,
        },
      });
      scheduled += 1;
    }

    if (expiryDate.getTime() > now + 5_000) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `Document expires today: ${doc.title}`,
          body: `Expiry date: ${doc.expiry_date}`,
          sound: 'default',
          ...ch,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: expiryDate,
          ...ch,
        },
      });
      scheduled += 1;
    }
  }

  return scheduled;
}
