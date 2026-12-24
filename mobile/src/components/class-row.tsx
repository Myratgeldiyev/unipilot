import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { formatTime, type ClassOccurrence, type ClassStatus } from '@/lib/schedule';
import { DEFAULT_COURSE_COLOR, radius, spacing, useColors } from '@/theme';

type ClassRowProps = {
  occurrence: ClassOccurrence;
  status?: ClassStatus;
};

export function ClassRow({ occurrence, status }: ClassRowProps) {
  const colors = useColors();
  const { session, course } = occurrence;
  const details = [course.code, session.label, session.room].filter(Boolean).join(' · ');

  return (
    <View style={[styles.row, status === 'past' && styles.past]}>
      <View style={styles.times}>
        <Text variant="subheadline" style={styles.time}>
          {formatTime(session.start_time)}
        </Text>
        <Text variant="footnote" color="secondaryLabel" style={styles.time}>
          {formatTime(session.end_time)}
        </Text>
      </View>
      <View style={[styles.bar, { backgroundColor: course.color ?? DEFAULT_COURSE_COLOR }]} />
      <View style={styles.body}>
        <Text variant="headline" numberOfLines={1}>
          {course.name}
        </Text>
        {details ? (
          <Text variant="subheadline" color="secondaryLabel" numberOfLines={1}>
            {details}
          </Text>
        ) : null}
      </View>
      {status === 'now' ? (
        <View style={[styles.badge, { backgroundColor: colors.tint }]}>
          <Text variant="caption" color="onTint" style={styles.badgeText}>
            NOW
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  past: {
    opacity: 0.45,
  },
  times: {
    width: 48,
  },
  time: {
    fontVariant: ['tabular-nums'],
  },
  bar: {
    width: 4,
    alignSelf: 'stretch',
    borderRadius: 2,
  },
  body: {
    flex: 1,
    gap: 2,
  },
  badge: {
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  badgeText: {
    fontWeight: '700',
  },
});
