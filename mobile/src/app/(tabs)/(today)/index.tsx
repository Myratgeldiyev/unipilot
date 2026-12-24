import { router } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { CheckInRow } from '@/components/check-in-row';
import { ClassRow } from '@/components/class-row';
import { SemesterPrompt } from '@/components/semester-prompt';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { displayNameOf, useSession } from '@/lib/auth';
import { pendingCheckIns } from '@/lib/attendance';
import { useAttendance, useRecordAttendance, useSchedule } from '@/lib/data';
import { greetingFor } from '@/lib/greeting';
import { addDays, cancellingPeriodOn, classStatus, classesOn, toISODate } from '@/lib/schedule';
import { spacing } from '@/theme';

export default function TodayScreen() {
  const { session } = useSession();
  const schedule = useSchedule();
  const now = new Date();
  const name = displayNameOf(session);
  const dateLabel = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  const today = classesOn(now, schedule);
  const tomorrowDate = addDays(now, 1);
  const tomorrow = classesOn(tomorrowDate, schedule);
  const cancelled = cancellingPeriodOn(toISODate(now), schedule.periods);
  const { data: records = [] } = useAttendance();
  const recordAttendance = useRecordAttendance();
  const pending = pendingCheckIns(now, schedule, records);

  return (
    <Screen>
      <View style={styles.header}>
        <Text variant="title2">
          {greetingFor(now)}
          {name ? `, ${name}` : ''}
        </Text>
        <Text variant="subheadline" color="secondaryLabel">
          {dateLabel}
        </Text>
      </View>

      {schedule.isLoading ? null : !schedule.semester ? (
        <SemesterPrompt />
      ) : schedule.courses.length === 0 ? (
        <View style={styles.stack}>
          <EmptyState
            symbol={{ ios: 'books.vertical', android: 'menu_book', web: 'menu_book' }}
            title="Add your courses"
            message="Once your courses have class times, today's schedule shows up here."
          />
          <Button title="Add Course" onPress={() => router.push('/course-form')} />
        </View>
      ) : (
        <>
          {pending.length > 0 ? (
            <ListSection header="Did you attend?">
              {pending.map((occurrence) => (
                <CheckInRow
                  key={`${occurrence.session.id}-${occurrence.date}`}
                  occurrence={occurrence}
                  disabled={recordAttendance.isPending}
                  onAnswer={(status) =>
                    recordAttendance.mutate(
                      {
                        course_id: occurrence.course.id,
                        session_id: occurrence.session.id,
                        occurred_on: occurrence.date,
                        status,
                      },
                      { onError: (error) => Alert.alert('Could not save attendance', error.message) },
                    )
                  }
                />
              ))}
            </ListSection>
          ) : null}
          <ListSection header="Today">
            {today.length > 0 ? (
              today.map((occurrence) => (
                <ClassRow key={occurrence.session.id} occurrence={occurrence} status={classStatus(occurrence, now)} />
              ))
            ) : (
              <Text color="secondaryLabel" style={styles.none}>
                {cancelled ? `No classes — ${cancelled.name}` : 'No classes today'}
              </Text>
            )}
          </ListSection>
          {tomorrow.length > 0 ? (
            <ListSection header="Tomorrow">
              {tomorrow.map((occurrence) => (
                <ClassRow key={occurrence.session.id} occurrence={occurrence} />
              ))}
            </ListSection>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  stack: {
    gap: spacing.lg,
  },
  none: {
    padding: spacing.lg,
  },
});
