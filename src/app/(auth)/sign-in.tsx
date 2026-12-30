import Ionicons from '@expo/vector-icons/Ionicons';
import { Link } from 'expo-router';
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
import { FontFamily, Radius, Spacing } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';
import { supabase } from '@/lib/supabase';

export default function SignInScreen() {
  const palette = usePalette();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSignIn() {
    const trimmedEmail = email.trim().toLowerCase();
    let valid = true;
    setEmailError('');
    setPasswordError('');
    setFormError('');

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setEmailError('Enter a valid email address.');
      valid = false;
    }
    if (!password) {
      setPasswordError('Enter your password.');
      valid = false;
    }
    if (!valid) return;

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
      if (error) {
        setFormError(error.message);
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
            <View style={[styles.logo, { backgroundColor: palette.accent }]}>
              <Ionicons name="wallet-outline" size={24} color={palette.onAccent} />
            </View>
            <Text style={[styles.title, { color: palette.text }]}>Sign in</Text>
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
              Continue to Personal Toolbox.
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
              textContentType="emailAddress"
            />
            <AppInput
              label="Password"
              value={password}
              onChangeText={(next) => {
                setPassword(next);
                if (passwordError) setPasswordError('');
              }}
              error={passwordError}
              placeholder="Enter password"
              autoCapitalize="none"
              autoComplete="password"
              textContentType="password"
              isPassword
              onSubmitEditing={handleSignIn}
            />
            {formError ? (
              <Text style={[styles.formError, { color: palette.expense }]}>{formError}</Text>
            ) : null}
            <Link href="/(auth)/forgot-password" style={[styles.forgot, { color: palette.accent }]}>
              Forgot password?
            </Link>
            <AppButton
              title="Sign in"
              onPress={handleSignIn}
              loading={loading}
              disabled={loading}
            />
          </View>

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: palette.textSecondary }]}>
              New account?{' '}
            </Text>
            <Link href="/(auth)/sign-up" style={[styles.footerLink, { color: palette.accent }]}>
              Create one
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
  header: { gap: Spacing.sm },
  logo: {
    width: 48,
    height: 48,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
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
  forgot: {
    alignSelf: 'flex-end',
    fontSize: 13,
    fontFamily: FontFamily.semibold,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerText: { fontSize: 14, fontFamily: FontFamily.medium },
  footerLink: { fontSize: 14, fontFamily: FontFamily.bold },
});
