// File summary: theme.ts - Light and dark theme colours and fonts (default Expo template file).
/**
 * Shared application theme. Light and dark modes derive from the same Ocean palette
 * so page-level components cannot drift into unrelated colors.
 */

import { Platform } from 'react-native';
import { FASHION_THEME } from './fashionTheme';

export const Colors = {
  light: {
    text: FASHION_THEME.text,
    background: FASHION_THEME.background,
    backgroundElement: FASHION_THEME.surfaceMuted,
    backgroundSelected: FASHION_THEME.primarySoft,
    textSecondary: FASHION_THEME.muted,
  },
  dark: {
    text: FASHION_THEME.background,
    background: FASHION_THEME.primaryDark,
    backgroundElement: FASHION_THEME.primary,
    backgroundSelected: FASHION_THEME.accentDark,
    textSecondary: FASHION_THEME.primarySoft,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
