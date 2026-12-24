import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { spacing, useColors } from '@/theme';

// Scrollable tab screen body. Automatic insets let the native large title collapse on scroll.
export function Screen({ children }: PropsWithChildren) {
  const colors = useColors();

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    gap: spacing.xl,
  },
});
