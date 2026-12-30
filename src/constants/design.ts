import { Platform } from 'react-native';

/**
 * R2 calm ledger design tokens.
 * Manrope weights 500, 600, and 700 are loaded in RootLayout.
 */
export const FontFamily = {
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  /** System fallback font guaranteed to render the Bengali Taka sign (৳). */
  system: Platform.select({
    ios: 'System',
    android: 'sans-serif',
    default: undefined,
  }),
} as const;

export const TypeScale = {
  balance: {
    fontSize: 34,
    lineHeight: 40,
    fontFamily: FontFamily.bold,
    letterSpacing: -0.6,
  },
  screenTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: FontFamily.bold,
    letterSpacing: -0.3,
  },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 23,
    fontFamily: FontFamily.bold,
    letterSpacing: -0.1,
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
    fontFamily: FontFamily.medium,
  },
  bodySemibold: {
    fontSize: 15,
    lineHeight: 21,
    fontFamily: FontFamily.semibold,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: FontFamily.medium,
  },
  captionSemibold: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: FontFamily.semibold,
  },
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  screenPadding: 16,
} as const;

export const Radius = {
  card: 16,
  control: 12,
  chip: 999,
} as const;

export const TouchTarget = {
  minHeight: 48,
} as const;
