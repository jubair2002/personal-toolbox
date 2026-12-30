import { Link, router } from 'expo-router';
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
import { FontFamily, Spacing } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';
import { supabase } from '@/lib/supabase';

export default function ForgotPasswordScreen() {
  const palette = usePalette();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSendCode() {
    const trimmedEmail = email.trim().toLowerCase();
    setEmailError('');
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setEmailError('Enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail);
      if (error) {
        setEmailError(error.message);
        return;
      }
      router.push({
        pathname: '/(auth)/verify-otp',
        params: { email: trimmedEmail, mode: 'recovery' },
      });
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
            <Text style={[styles.title, { color: palette.text }]}>Reset password</Text>
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
              Enter your email to receive a 6-digit verification code.
            </Text>
          </View>

          <View style={styles.form}>
            <AppInput
              label="Email"
              value={email}
              onChangeText={(next) => {
                setEmail(next);
                if (emailError) setEmailError('');
              }}
              error={emailError}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              onSubmitEditing={handleSendCode}
            />
            <AppButton
              title="Send reset code"
              onPress={handleSendCode}
              loading={loading}
              disabled={loading}
            />
          </View>

          <Link href="/(auth)/sign-in" style={[styles.back, { color: palette.accent }]}>
            Back to sign in
          </Link>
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
  back: {
    textAlign: 'center',
    fontSize: 14,
    fontFamily: FontFamily.bold,
  },
});
