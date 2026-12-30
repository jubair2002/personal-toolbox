import AsyncStorage from '@react-native-async-storage/async-storage';
import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

const PUSH_TOKEN_KEY = 'toolbox_push_token';
let alertChannelReady = false;
let alertChannelAttempted = false;

export function isExpoGo(): boolean {
  return isRunningInExpoGo();
}

export async function registerPushToken(userId: string): Promise<{
  status: 'registered' | 'expo_go' | 'simulator' | 'denied' | 'missing_project_id' | 'error';
  token?: string;
  message?: string;
}> {
  if (Platform.OS === 'web' || !Device.isDevice) {
    return { status: 'simulator', message: 'Push alerts require a physical Android device.' };
  }

  // Expo Go does not support remote FCM push tokens in SDK 58.
  if (isExpoGo()) {
    return {
      status: 'expo_go',
      message: 'Remote push activates in your development build or APK.',
    };
  }

  if (Platform.OS === 'android' && !alertChannelReady && !alertChannelAttempted) {
    alertChannelAttempted = true;
    try {
      await Notifications.setNotificationChannelAsync('toolbox-alerts', {
        name: 'Website Alerts',
        importance: AndroidImportance.HIGH,
        sound: 'default',
      });
      alertChannelReady = true;
    } catch (err) {
      console.warn('Website alerts channel setup skipped:', err);
    }
  }

  const current = await Notifications.getPermissionsAsync();
  let granted = current.granted;
  if (!granted) {
    const requested = await Notifications.requestPermissionsAsync();
    granted = requested.granted;
  }
  if (!granted) {
    return { status: 'denied', message: 'Notification permission was denied.' };
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    return {
      status: 'missing_project_id',
      message: 'Run `eas init` to attach an EAS project ID before enabling push alerts.',
    };
  }

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    const deviceName = [Device.manufacturer, Device.modelName].filter(Boolean).join(' ') || 'Android';

    const { error } = await supabase.from('push_tokens').upsert(
      {
        user_id: userId,
        token,
        device_name: deviceName,
      },
      { onConflict: 'user_id,token' }
    );

    if (error) return { status: 'error', message: error.message };
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
    return { status: 'registered', token };
  } catch (err) {
    return {
      status: 'error',
      message: err instanceof Error ? err.message : 'Could not register push token.',
    };
  }
}

export async function unregisterCurrentPushToken(userId: string | undefined): Promise<void> {
  if (!userId) return;
  try {
    const savedToken = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
    if (savedToken) {
      await supabase
        .from('push_tokens')
        .delete()
        .eq('user_id', userId)
        .eq('token', savedToken);
      await AsyncStorage.removeItem(PUSH_TOKEN_KEY);
    }
  } catch {
    // Do not block sign out if push cleanup fails.
  }
}
