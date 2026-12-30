import { Palette, type AppPalette } from '@/constants/palette';
import { usePreferences } from '@/lib/preferences';

export function usePalette(): AppPalette {
  const { resolvedScheme } = usePreferences();
  return resolvedScheme === 'dark' ? Palette.dark : Palette.light;
}
