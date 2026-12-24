import 'expo-sqlite/localStorage/install';

import { createContext, use, useState, type PropsWithChildren } from 'react';
import { Appearance } from 'react-native';

export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'unipilot.themePreference';

export function parseThemePreference(value: string | null): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

function applyThemePreference(preference: ThemePreference) {
  // Overrides the color scheme for the whole app, native tab bar and headers included.
  Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
}

function readStoredPreference(): ThemePreference {
  return parseThemePreference(globalThis.localStorage.getItem(STORAGE_KEY));
}

// Apply before the first render so the app never flashes the wrong theme.
applyThemePreference(readStoredPreference());

const ThemePreferenceContext = createContext<{
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
} | null>(null);

export function ThemePreferenceProvider({ children }: PropsWithChildren) {
  const [preference, setPreferenceState] = useState(readStoredPreference);

  function setPreference(next: ThemePreference) {
    setPreferenceState(next);
    globalThis.localStorage.setItem(STORAGE_KEY, next);
    applyThemePreference(next);
  }

  return (
    <ThemePreferenceContext.Provider value={{ preference, setPreference }}>
      {children}
    </ThemePreferenceContext.Provider>
  );
}

export function useThemePreference() {
  const value = use(ThemePreferenceContext);
  if (!value) {
    throw new Error('useThemePreference must be used inside <ThemePreferenceProvider>');
  }
  return value;
}
