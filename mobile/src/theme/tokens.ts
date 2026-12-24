// iOS system palette, used on both platforms so the app looks the same everywhere.
export const palette = {
  light: {
    background: '#F2F2F7',
    surface: '#FFFFFF',
    label: '#000000',
    secondaryLabel: '#3C3C4399',
    tertiaryLabel: '#3C3C434D',
    separator: '#3C3C434A',
    fill: '#7676801F',
    tint: '#000000',
    onTint: '#FFFFFF',
    destructive: '#FF3B30',
    success: '#34C759',
    warning: '#FF9500',
  },
  dark: {
    background: '#000000',
    surface: '#1C1C1E',
    label: '#FFFFFF',
    secondaryLabel: '#EBEBF599',
    tertiaryLabel: '#EBEBF54D',
    separator: '#54545899',
    fill: '#7676803D',
    // Monochrome accent: black in light mode, white in dark mode.
    tint: '#FFFFFF',
    onTint: '#000000',
    destructive: '#FF453A',
    success: '#30D158',
    warning: '#FF9F0A',
  },
} as const;

export type Colors = { [K in keyof typeof palette.light]: string };

// Apple's Dynamic Type sizes at the default ("Large") setting.
export const typography = {
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: '700' },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: '700' },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: '600' },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400' },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: '400' },
  subheadline: { fontSize: 15, lineHeight: 20, fontWeight: '400' },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
} as const;

export type TypographyVariant = keyof typeof typography;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 10,
  lg: 12,
  xl: 16,
} as const;
