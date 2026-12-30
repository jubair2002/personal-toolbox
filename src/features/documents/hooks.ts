import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type DocumentItem = Database['public']['Tables']['documents']['Row'];

export function useDocuments() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['documents', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('documents')
        .select('*')
        .order('expiry_date', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useUploadDocument() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { title: string; expiryDate: string | null }) => {
      if (!user?.id) throw new Error('Please sign in first.');

      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        throw new Error('Photo library permission is required to upload a document image.');
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.9,
        exif: false,
      });

      if (result.canceled || !result.assets?.[0]?.uri) return null;

      const context = ImageManipulator.manipulate(result.assets[0].uri);
      context.resize({ width: 1600 });
      const rendered = await context.renderAsync();
      const processed = await rendered.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.82,
      });

      const file = new File(processed.uri);
      const arrayBuffer = await file.arrayBuffer();
      if (arrayBuffer.byteLength < 100) {
        throw new Error('Could not read image data from device. Please try another file.');
      }
      const filePath = `${user.id}/doc-${Date.now()}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from('documents')
        .upload(filePath, arrayBuffer, { contentType: 'image/jpeg', upsert: false });
      if (uploadError) throw uploadError;

      const { error: dbError } = await supabase.from('documents').insert({
        user_id: user.id,
        title: input.title.trim(),
        file_path: filePath,
        expiry_date: input.expiryDate,
      });
      if (dbError) {
        await supabase.storage.from('documents').remove([filePath]);
        throw dbError;
      }

      return true;
    },
    onSuccess: (done) => {
      if (done) {
        queryClient.invalidateQueries({ queryKey: ['documents'] });
      }
    },
  });
}

export async function shareDocumentFile(doc: DocumentItem): Promise<void> {
  const { data, error } = await supabase.storage
    .from('documents')
    .createSignedUrl(doc.file_path, 300);
  if (error || !data?.signedUrl) {
    throw error ?? new Error('Could not generate secure link.');
  }

  const safeName = doc.title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40) || 'document';
  const ext = doc.file_path.split('.').pop() || 'jpg';
  const destination = new File(Paths.cache, `${safeName}.${ext}`);
  const downloaded = await File.downloadFileAsync(data.signedUrl, destination, {
    idempotent: true,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(downloaded.uri, { dialogTitle: doc.title });
  } else {
    throw new Error('Sharing is not available on this device.');
  }
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (doc: DocumentItem) => {
      await supabase.storage.from('documents').remove([doc.file_path]);
      const { error } = await supabase.from('documents').delete().eq('id', doc.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
  });
}
