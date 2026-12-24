import { useQueryClient } from '@tanstack/react-query';
import { useState, type PropsWithChildren } from 'react';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { spacing, useColors } from '@/theme';

type ScreenProps = PropsWithChildren<{
  /** Pull down to reload every query from the server. */
  refreshable?: boolean;
}>;

// Scrollable tab screen body. Automatic insets let the native large title collapse on scroll.
export function Screen({ children, refreshable = false }: ScreenProps) {
  const colors = useColors();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={
        refreshable ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.secondaryLabel} /> : undefined
      }>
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
