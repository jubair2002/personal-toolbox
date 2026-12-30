import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

function escapeCsvCell(value: unknown): string {
  const raw = value == null ? '' : String(value);
  // Guard against spreadsheet formula injection when opened in Excel/Sheets.
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/**
 * Generates an RFC 4180 CSV file in the cache directory and opens the share sheet.
 */
export async function exportRowsAsCsv(
  fileNameBase: string,
  headers: string[],
  rows: unknown[][]
): Promise<void> {
  const safeName = fileNameBase.replace(/[^a-zA-Z0-9_-]/g, '-');
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const csv = lines.join('\r\n');

  const file = new File(Paths.cache, `${safeName}-${Date.now()}.csv`);
  file.write(csv);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('File sharing is not available on this device.');
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    dialogTitle: `Export ${safeName}`,
    UTI: 'public.comma-separated-values-text',
  });
}
