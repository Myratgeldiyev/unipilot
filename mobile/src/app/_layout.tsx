import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { SessionProvider, useSession } from '@/lib/auth';
import { QueryProvider } from '@/lib/query-client';
import { typography, useColors, useNavigationTheme } from '@/theme';
import { ThemePreferenceProvider } from '@/theme/appearance';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <ThemePreferenceProvider>
      <QueryProvider>
        <SessionProvider>
          <RootNavigator />
        </SessionProvider>
      </QueryProvider>
    </ThemePreferenceProvider>
  );
}

function RootNavigator() {
  const { session, isLoading } = useSession();
  const navigationTheme = useNavigationTheme();
  const colors = useColors();

  useEffect(() => {
    if (!isLoading) SplashScreen.hideAsync();
  }, [isLoading]);

  // Keep the splash screen up until we know whether a session exists.
  if (isLoading) return null;

  const modal = {
    presentation: 'modal',
    headerShown: true,
    headerShadowVisible: false,
    headerStyle: { backgroundColor: colors.background },
    headerTitleStyle: { ...typography.headline, color: colors.label },
    headerTintColor: colors.tint,
    contentStyle: { backgroundColor: colors.background },
  } as const;

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="semester-form" options={modal} />
          <Stack.Screen name="course-form" options={modal} />
          <Stack.Screen name="session-form" options={modal} />
          <Stack.Screen name="component-form" options={modal} />
          <Stack.Screen name="assessment-form" options={modal} />
          <Stack.Screen name="import-document" options={modal} />
          <Stack.Screen name="study-plan" options={modal} />
          <Stack.Screen name="letter-scale" options={modal} />
          <Stack.Screen name="grade-template" options={modal} />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
