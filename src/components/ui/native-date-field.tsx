import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppInput } from '@/components/ui/app-input';
import { DateField } from '@/components/ui/date-field';
import { FontFamily, Radius, Spacing } from '@/constants/design';
import { usePalette } from '@/hooks/use-palette';

type NativeDateFieldProps = {
  label: string;
  mode: 'date' | 'time' | 'datetime';
  value: Date | null;
  onChange: (next: Date | null) => void;
  placeholder?: string;
  clearable?: boolean;
  error?: string;
};

function formatDisplay(mode: 'date' | 'time' | 'datetime', value: Date | null): string {
  if (!value || Number.isNaN(value.getTime())) return '';
  if (mode === 'date') return format(value, 'd MMM yyyy');
  if (mode === 'time') return format(value, 'h:mm a');
  return format(value, 'd MMM yyyy, h:mm a');
}

function formatWebInput(mode: 'date' | 'time' | 'datetime', value: Date | null): string {
  if (!value || Number.isNaN(value.getTime())) return '';
  if (mode === 'date') return format(value, 'yyyy-MM-dd');
  if (mode === 'time') return format(value, 'HH:mm');
  return format(value, 'yyyy-MM-dd HH:mm');
}

/**
 * Native date/time picker backed by @react-native-community/datetimepicker.
 * On Android, 'datetime' chains the native Date dialog into the Time dialog.
 * On Web, falls back cleanly to a text input.
 */
export function NativeDateField({
  label,
  mode,
  value,
  onChange,
  placeholder,
  clearable = false,
  error,
}: NativeDateFieldProps) {
  const palette = usePalette();
  const [androidStep, setAndroidStep] = useState<'none' | 'date' | 'time'>('none');
  const [pendingDate, setPendingDate] = useState<Date | null>(null);
  const [iosOpen, setIosOpen] = useState(false);

  if (Platform.OS === 'web') {
    const hint =
      mode === 'date' ? 'YYYY-MM-DD' : mode === 'time' ? 'HH:mm' : 'YYYY-MM-DD HH:mm';
    return (
      <AppInput
        label={label}
        value={formatWebInput(mode, value)}
        placeholder={placeholder ?? hint}
        error={error}
        onChangeText={(raw) => {
          const t = raw.trim();
          if (!t) {
            onChange(null);
            return;
          }
          if (mode === 'time') {
            if (/^\d{2}:\d{2}$/.test(t)) {
              const [h, m] = t.split(':').map(Number);
              const d = new Date();
              d.setHours(h, m, 0, 0);
              onChange(d);
            }
            return;
          }
          const normalized = t.includes('T') ? t : t.replace(' ', 'T');
          const parsed = new Date(normalized);
          if (!Number.isNaN(parsed.getTime())) {
            onChange(parsed);
          }
        }}
      />
    );
  }

  function handleOpen() {
    if (Platform.OS === 'android') {
      setPendingDate(value ?? new Date());
      setAndroidStep(mode === 'time' ? 'time' : 'date');
    } else {
      setIosOpen((prev) => !prev);
    }
  }

  function handleAndroidChange(event: DateTimePickerEvent, selected?: Date) {
    if (event.type !== 'set' || !selected) {
      setAndroidStep('none');
      setPendingDate(null);
      return;
    }

    if (mode === 'datetime' && androidStep === 'date') {
      const merged = new Date(pendingDate ?? value ?? new Date());
      merged.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
      setPendingDate(merged);
      setAndroidStep('time');
      return;
    }

    if (mode === 'datetime' && androidStep === 'time') {
      const merged = new Date(pendingDate ?? value ?? new Date());
      merged.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
      setAndroidStep('none');
      setPendingDate(null);
      onChange(merged);
      return;
    }

    setAndroidStep('none');
    setPendingDate(null);
    onChange(selected);
  }

  function handleIosChange(_event: DateTimePickerEvent, selected?: Date) {
    if (selected) {
      onChange(selected);
    }
  }

  const icon = mode === 'time' ? 'time-outline' : 'calendar-outline';

  return (
    <View style={styles.wrap}>
      <DateField
        label={label}
        value={formatDisplay(mode, value)}
        placeholder={placeholder ?? (mode === 'time' ? 'Pick time' : 'Pick date')}
        icon={icon}
        error={error}
        onPress={handleOpen}
      />

      {clearable && value ? (
        <Pressable
          onPress={() => onChange(null)}
          hitSlop={8}
          style={styles.clearBtn}>
          <Text style={[styles.clearText, { color: palette.expense }]}>Clear {label.toLowerCase()}</Text>
        </Pressable>
      ) : null}

      {Platform.OS === 'android' && androidStep !== 'none' ? (
        <DateTimePicker
          value={pendingDate ?? value ?? new Date()}
          mode={androidStep === 'time' ? 'time' : 'date'}
          is24Hour={false}
          onChange={handleAndroidChange}
        />
      ) : null}

      {Platform.OS === 'ios' && iosOpen ? (
        <View
          style={[
            styles.iosBox,
            { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
          ]}>
          <DateTimePicker
            value={value ?? new Date()}
            mode={mode}
            display="spinner"
            onChange={handleIosChange}
          />
          <Pressable
            onPress={() => setIosOpen(false)}
            style={[styles.iosDone, { backgroundColor: palette.accent }]}>
            <Text style={[styles.iosDoneText, { color: palette.onAccent }]}>Done</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  clearBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
  },
  clearText: {
    fontSize: 12,
    fontFamily: FontFamily.semibold,
  },
  iosBox: {
    borderRadius: Radius.control,
    borderWidth: 1,
    padding: Spacing.sm,
    gap: Spacing.sm,
  },
  iosDone: {
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iosDoneText: {
    fontSize: 14,
    fontFamily: FontFamily.bold,
  },
});
