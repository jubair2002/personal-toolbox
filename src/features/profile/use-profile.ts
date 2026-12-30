import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type Profile = Database['public']['Tables']['profiles']['Row'];

export function useProfile() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['profile', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user!.id)
        .single();

      if (error) throw error;
      return data;
    },
  });
}

export function useAvatarUrl(avatarPath: string | null | undefined) {
  return useQuery({
    queryKey: ['avatar-url', avatarPath],
    enabled: Boolean(avatarPath),
    staleTime: 1000 * 60 * 30,
    queryFn: async () => {
      if (!avatarPath) return null;
      const { data, error } = await supabase.storage
        .from('avatars')
        .createSignedUrl(avatarPath, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
}

export function useUploadAvatar() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!user?.id) throw new Error('Please sign in first.');

      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        throw new Error('Photo library permission is required to choose a profile picture.');
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.9,
        exif: false,
      });

      if (result.canceled || !result.assets?.[0]?.uri) {
        return null;
      }

      const sourceUri = result.assets[0].uri;

      // Resize and compress with SDK 58 ImageManipulator API.
      const context = ImageManipulator.manipulate(sourceUri);
      context.resize({ width: 512 });
      const rendered = await context.renderAsync();
      const processed = await rendered.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.78,
      });

      const file = new File(processed.uri);
      const arrayBuffer = await file.arrayBuffer();
      if (arrayBuffer.byteLength < 100) {
        throw new Error('Could not read image data from device. Please try another photo.');
      }
      const storagePath = `${user.id}/avatar-${Date.now()}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(storagePath, arrayBuffer, {
          contentType: 'image/jpeg',
          upsert: true,
        });

      if (uploadError) throw uploadError;

      const { data: updated, error: profileError } = await supabase
        .from('profiles')
        .update({ avatar_path: storagePath })
        .eq('id', user.id)
        .select()
        .single();

      if (profileError) throw profileError;
      return updated;
    },
    onSuccess: (updated) => {
      if (updated) {
        queryClient.setQueryData(['profile', user?.id], updated);
        queryClient.invalidateQueries({ queryKey: ['avatar-url'] });
      }
    },
  });
}

export function useUpdateProfile() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { full_name: string; currency: string }) => {
      if (!user?.id) throw new Error('You must be signed in to update your profile.');
      const { data, error } = await supabase
        .from('profiles')
        .update({
          full_name: input.full_name.trim(),
          currency: input.currency.trim().toUpperCase(),
        })
        .eq('id', user.id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['profile', user?.id], updated);
    },
  });
}
