import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { useToast } from '@/components/ui/toast';
import { FontFamily, Spacing } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function VerifyOtpScreen() {
  const palette = usePalette();
  const toast = useToast();
  const { setIsRecoveringPassword } = useAuth();
  const params = useLocalSearchParams<{ email?: string; mode?: string }>();

  const email = (params.email ?? '').trim().toLowerCase();
  const isRecovery = params.mode === 'recovery';

  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleVerifyOtp() {
    const trimmedCode = code.replace(/\D/g, '').slice(0, 6);
    setCodeError('');
    if (!email || trimmedCode.length !== 6) {
      setCodeError('Enter the 6-digit code from your email.');
      return;
    }

    setLoading(true);
    try {
      if (isRecovery) setIsRecoveringPassword(true);
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: trimmedCode,
        type: isRecovery ? 'recovery' : 'signup',
      });
      if (error) {
        if (isRecovery) setIsRecoveringPassword(false);
        setCodeError(error.message);
        return;
      }
      if (isRecovery) setOtpVerified(true);
    } finally {
      setLoading(false);
    }
  }

  async function handleSetNewPassword() {
    setPasswordError('');
    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setPasswordError(error.message);
        return;
      }
      setIsRecoveringPassword(false);
      toast.success('Password updated.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (!email) return;
    setLoading(true);
    setCodeError('');
    try {
      const { error } = isRecovery
        ? await supabase.auth.resetPasswordForEmail(email)
        : await supabase.auth.resend({ type: 'signup', email });
      if (error) {
        setCodeError(error.message);
      } else {
        toast.success('A new 6-digit code was sent.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: palette.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: palette.text }]}>
              {otpVerified ? 'New password' : isRecovery ? 'Enter reset code' : 'Verify email'}
            </Text>
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
              {otpVerified
                ? 'Choose a password with at least 8 characters.'
                : `Enter the 6-digit code sent to ${email || 'your email'}.`}
            </Text>
          </View>

          <View style={styles.form}>
            {!otpVerified ? (
              <>
                <AppInput
                  label="6-digit code"
                  value={code}
                  onChangeText={(next) => {
                    setCode(next.replace(/\D/g, '').slice(0, 6));
                    if (codeError) setCodeError('');
                  }}
                  error={codeError}
                  placeholder="000000"
                  keyboardType="number-pad"
                  maxLength={6}
                  autoComplete="one-time-code"
                  onSubmitEditing={handleVerifyOtp}
                  style={styles.codeInput}
                />
                <AppButton
                  title="Verify code"
                  onPress={handleVerifyOtp}
                  loading={loading}
                  disabled={loading}
                />
                <AppButton
                  title="Resend code"
                  variant="secondary"
                  onPress={handleResend}
                  disabled={loading || !email}
                />
              </>
            ) : (
              <>
                <AppInput
                  label="New password"
                  value={newPassword}
                  onChangeText={(next) => {
                    setNewPassword(next);
                    if (passwordError) setPasswordError('');
                  }}
                  error={passwordError}
                  placeholder="Minimum 8 characters"
                  autoCapitalize="none"
                  autoComplete="new-password"
                  isPassword
                  onSubmitEditing={handleSetNewPassword}
                />
                <AppButton
                  title="Save password"
                  onPress={handleSetNewPassword}
                  loading={loading}
                  disabled={loading}
                />
              </>
            )}
          </View>

          <AppButton
            title="Back to sign in"
            variant="secondary"
            onPress={() => {
              setIsRecoveringPassword(false);
              router.replace('/(auth)/sign-in');
            }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.xl,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    gap: Spacing.xl,
  },
  header: { gap: Spacing.xs },
  title: {
    fontSize: 28,
    fontFamily: FontFamily.bold,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: FontFamily.medium,
  },
  form: { gap: Spacing.md },
  codeInput: {
    fontSize: 22,
    letterSpacing: 6,
    textAlign: 'center',
    fontFamily: FontFamily.bold,
  },
});
