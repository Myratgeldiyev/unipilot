import { useQuery } from '@tanstack/react-query';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { fetchCoachBrief } from '@/lib/api';
import { toISODate } from '@/lib/schedule';
import { radius, spacing, useColors } from '@/theme';

/** Daily AI note at the top of Today. Hidden when the coach can't be reached. */
export function CoachCard() {
  const colors = useColors();
  const today = toISODate(new Date());
  const { data, refetch, isFetching } = useQuery({
    // One note per day; the persisted query cache keeps it across launches.
    queryKey: ['coach-brief', today],
    queryFn: fetchCoachBrief,
    staleTime: Infinity,
    retry: false,
  });

  if (!data) return null;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.header}>
        <SymbolView name={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }} size={16} tintColor={colors.label} />
        <Text variant="footnote" color="secondaryLabel" style={styles.label}>
          COACH
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh coach note"
          disabled={isFetching}
          hitSlop={8}
          onPress={() => refetch()}
          style={({ pressed }) => (pressed || isFetching) && styles.pressed}>
          <SymbolView
            name={{ ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' }}
            size={15}
            tintColor={colors.secondaryLabel}
          />
        </Pressable>
      </View>
      <Text variant="headline">{data.headline}</Text>
      {data.points.map((point) => (
        <View key={point} style={styles.point}>
          <Text color="secondaryLabel">•</Text>
          <Text variant="subheadline" style={styles.pointText}>
            {point}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  label: {
    flex: 1,
    fontWeight: '600',
  },
  point: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  pointText: {
    flex: 1,
  },
  pressed: {
    opacity: 0.4,
  },
});
