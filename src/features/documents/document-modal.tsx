import { format } from 'date-fns';
import { useState } from 'react';
import { Alert, Text } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { NativeDateField } from '@/components/ui/native-date-field';
import { SheetModal } from '@/components/ui/sheet-modal';
import { useToast } from '@/components/ui/toast';
import { useUploadDocument } from '@/features/documents/hooks';
import { usePalette } from '@/hooks/use-palette';

export function DocumentModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  return (
    <SheetModal visible={visible} title="Upload document" onClose={onClose}>
      {visible ? <DocumentForm onClose={onClose} /> : null}
    </SheetModal>
  );
}

function DocumentForm({ onClose }: { onClose: () => void }) {
  const palette = usePalette();
  const toast = useToast();
  const uploadDoc = useUploadDocument();
  const [title, setTitle] = useState('');
  const [expiryDate, setExpiryDate] = useState<Date | null>(null);

  async function handleUpload() {
    if (!title.trim()) {
      Alert.alert('Title required', 'Enter a document name such as Passport or NID.');
      return;
    }

    try {
      const done = await uploadDoc.mutateAsync({
        title,
        expiryDate: expiryDate ? format(expiryDate, 'yyyy-MM-dd') : null,
      });
      if (done) {
        toast.success('Document uploaded.');
        onClose();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    }
  }

  return (
    <>
      <AppInput
        label="Document title"
        value={title}
        onChangeText={setTitle}
        placeholder="Passport, NID, Warranty"
      />
      <NativeDateField
        label="Expiry date (optional)"
        mode="date"
        value={expiryDate}
        onChange={setExpiryDate}
        clearable
      />
      <Text style={{ color: palette.textSecondary, fontSize: 12, lineHeight: 18 }}>
        Stored in a private bucket scoped to your account.
      </Text>
      <AppButton
        title="Choose image & upload"
        onPress={handleUpload}
        loading={uploadDoc.isPending}
      />
    </>
  );
}
