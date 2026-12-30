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

export default function SignUpScreen() {
  const palette = usePalette();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSignUp() {
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    let valid = true;
    setNameError('');
    setEmailError('');
    setPasswordError('');
    setFormError('');

    if (!trimmedName) {
      setNameError('Enter your full name.');
      valid = false;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setEmailError('Enter a valid email address.');
      valid = false;
    }
    if (password.length < 8) {
      setPasswordError('Password must be at least 8 characters.');
      valid = false;
    }
    if (!valid) return;

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: { data: { full_name: trimmedName } },
      });
      if (error) {
        setFormError(error.message);
        return;
      }
      if (!data.session) {
        router.push({
          pathname: '/(auth)/verify-otp',
          params: { email: trimmedEmail, mode: 'signup' },
        });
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
            <Text style={[styles.title, { color: palette.text }]}>Create account</Text>
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
              One place for money, tasks, and daily tools.
            </Text>
          </View>

          <View style={styles.form}>
            <AppInput
              label="Full name"
              value={fullName}
              onChangeText={(next) => {
                setFullName(next);
                if (nameError) setNameError('');
              }}
              error={nameError}
              placeholder="Your name"
              autoCapitalize="words"
              autoComplete="name"
            />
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
            />
            <AppInput
              label="Password"
              value={password}
              onChangeText={(next) => {
                setPassword(next);
                if (passwordError) setPasswordError('');
              }}
              error={passwordError}
              placeholder="Minimum 8 characters"
              autoCapitalize="none"
              autoComplete="new-password"
              isPassword
              onSubmitEditing={handleSignUp}
            />
            {formError ? (
              <Text style={[styles.formError, { color: palette.expense }]}>{formError}</Text>
            ) : null}
            <AppButton
              title="Create account"
              onPress={handleSignUp}
              loading={loading}
              disabled={loading}
            />
          </View>

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: palette.textSecondary }]}>
              Already registered?{' '}
            </Text>
            <Link href="/(auth)/sign-in" style={[styles.footerLink, { color: palette.accent }]}>
              Sign in
            </Link>
          </View>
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
  formError: { fontSize: 13, fontFamily: FontFamily.medium },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerText: { fontSize: 14, fontFamily: FontFamily.medium },
  footerLink: { fontSize: 14, fontFamily: FontFamily.bold },
});
