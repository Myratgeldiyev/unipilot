import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { spacing, useColors } from '@/theme';

import { Text } from './text';

type EmptyStateProps = {
  symbol: SymbolViewProps['name'];
  title: string;
  message: string;
};

export function EmptyState({ symbol, title, message }: EmptyStateProps) {
  const colors = useColors();

  return (
    <View style={styles.container}>
      <SymbolView name={symbol} size={48} tintColor={colors.tertiaryLabel} />
      <Text variant="title3" style={styles.center}>
        {title}
      </Text>
      <Text variant="subheadline" color="secondaryLabel" style={styles.center}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl * 2,
    paddingHorizontal: spacing.xl,
  },
  center: {
    textAlign: 'center',
  },
});
