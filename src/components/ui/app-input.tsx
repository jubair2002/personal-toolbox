import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import { FontFamily, Radius, TouchTarget } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';
import { usePreferences } from '@/lib/preferences';

type AppInputProps = TextInputProps & {
  label: string;
  error?: string;
  isPassword?: boolean;
};

export function AppInput({
  label,
  error,
  isPassword = false,
  style,
  onFocus,
  onBlur,
  editable = true,
  ...props
}: AppInputProps) {
  const palette = usePalette();
  const { resolvedScheme: scheme } = usePreferences();
  const [hidden, setHidden] = useState(isPassword);
  const [focused, setFocused] = useState(false);

  const placeholderColor =
    scheme === 'dark' ? 'rgba(139, 151, 173, 0.45)' : 'rgba(100, 116, 139, 0.55)';

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: !editable ? palette.surfaceMuted : palette.background,
            borderColor: error
              ? palette.danger
              : focused
                ? palette.accent
                : palette.border,
          },
        ]}>
        <TextInput
          {...props}
          editable={editable}
          placeholderTextColor={placeholderColor}
          secureTextEntry={isPassword && hidden}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            {
              color: !editable ? palette.textSecondary : palette.text,
            },
            style,
          ]}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setHidden((prev) => !prev)}
            hitSlop={10}
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}>
            <Ionicons
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={19}
              color={palette.textSecondary}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={[styles.error, { color: palette.danger }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontFamily: FontFamily.semibold,
  },
  inputWrap: {
    minHeight: TouchTarget.minHeight,
    borderWidth: 1,
    borderRadius: Radius.control,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: FontFamily.medium,
    minHeight: TouchTarget.minHeight - 2,
  },
  error: {
    fontSize: 13,
    fontFamily: FontFamily.medium,
  },
});
