import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { usePalette } from '@/hooks/use-palette';

type AvatarProps = {
  uri?: string | null;
  name: string;
  size?: number;
  loading?: boolean;
  onEdit?: () => void;
};

export function Avatar({ uri, name, size = 78, loading = false, onEdit }: AvatarProps) {
  const palette = usePalette();
  const initials = name
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const content = (
    <View style={{ width: size, height: size }}>
      {uri ? (
        <Image
          source={{ uri }}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: palette.surfaceMuted,
          }}
          contentFit="cover"
        />
      ) : (
        <View
          style={[
            styles.fallback,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: palette.accent,
            },
          ]}>
          <Text style={[styles.initials, { fontSize: Math.round(size * 0.34) }]}>
            {initials || 'U'}
          </Text>
        </View>
      )}

      {loading ? (
        <View
          style={[
            styles.loaderOverlay,
            { borderRadius: size / 2 },
          ]}>
          <ActivityIndicator color="#FFFFFF" size="small" />
        </View>
      ) : null}

      {onEdit ? (
        <View
          style={[
            styles.editBadge,
            {
              backgroundColor: palette.accent,
              borderColor: palette.background,
            },
          ]}>
          <Ionicons name="camera" size={14} color="#FFFFFF" />
        </View>
      ) : null}
    </View>
  );

  if (onEdit) {
    return (
      <Pressable
        onPress={onEdit}
        disabled={loading}
        accessibilityRole="button"
        accessibilityLabel="Change profile picture"
        style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
        {content}
      </Pressable>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  loaderOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
