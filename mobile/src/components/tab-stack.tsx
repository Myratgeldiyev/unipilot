import { Stack } from 'expo-router';

import { typography, useColors } from '@/theme';

// Each tab owns a native stack with an iOS large title that collapses on scroll.
export function TabStack({ title }: { title: string }) {
  const colors = useColors();

  return (
    <Stack
      screenOptions={{
        headerLargeTitleEnabled: true,
        headerShadowVisible: false,
        headerLargeTitleShadowVisible: false,
        headerStyle: { backgroundColor: colors.background },
        headerLargeStyle: { backgroundColor: colors.background },
        headerTitleStyle: { ...typography.headline, color: colors.label },
        headerLargeTitleStyle: { color: colors.label },
        headerTintColor: colors.tint,
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="index" options={{ title }} />
    </Stack>
  );
}
