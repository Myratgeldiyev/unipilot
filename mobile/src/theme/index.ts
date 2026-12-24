import { DarkTheme, DefaultTheme, type Theme } from 'expo-router';
import { useColorScheme } from 'react-native';

import { palette, type Colors } from './tokens';

export * from './tokens';

export function useColors(): Colors {
  return palette[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

export function useNavigationTheme(): Theme {
  const isDark = useColorScheme() === 'dark';
  const colors = palette[isDark ? 'dark' : 'light'];
  const base = isDark ? DarkTheme : DefaultTheme;

  return {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.tint,
      background: colors.background,
      card: colors.background,
      text: colors.label,
      border: colors.separator,
    },
  };
}
