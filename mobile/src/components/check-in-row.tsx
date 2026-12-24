import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { formatTime, parseISODate, type ClassOccurrence } from '@/lib/schedule';
import { DEFAULT_COURSE_COLOR, radius, spacing, useColors } from '@/theme';

type CheckInRowProps = {
  occurrence: ClassOccurrence;
  onAnswer: (status: 'attended' | 'absent') => void;
  disabled?: boolean;
};

function dayLabel(date: string) {
  return parseISODate(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function CheckInRow({ occurrence, onAnswer, disabled }: CheckInRowProps) {
  const colors = useColors();
  const { course, session, date } = occurrence;

  return (
    <View style={styles.row}>
      <View style={[styles.bar, { backgroundColor: course.color ?? DEFAULT_COURSE_COLOR }]} />
      <View style={styles.body}>
        <Text variant="headline" numberOfLines={1}>
          {course.name}
        </Text>
        <Text variant="subheadline" color="secondaryLabel">
          {dayLabel(date)} · {formatTime(session.start_time)}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Missed ${course.name}`}
        disabled={disabled}
        onPress={() => onAnswer('absent')}
        style={({ pressed }) => [styles.answer, { backgroundColor: colors.fill }, pressed && styles.pressed]}>
        <Text variant="subheadline" color="destructive" style={styles.answerText}>
          Missed
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Attended ${course.name}`}
        disabled={disabled}
        onPress={() => onAnswer('attended')}
        style={({ pressed }) => [styles.answer, { backgroundColor: colors.tint }, pressed && styles.pressed]}>
        <Text variant="subheadline" color="onTint" style={styles.answerText}>
          Attended
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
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
  answer: {
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  answerText: {
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.6,
  },
});
