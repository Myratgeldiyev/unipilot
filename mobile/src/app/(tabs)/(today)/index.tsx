import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Alert, StyleSheet, View } from 'react-native';

import { CheckInRow } from '@/components/check-in-row';
import { CoachCard } from '@/components/coach-card';
import { ClassRow } from '@/components/class-row';
import { OfflineNotice } from '@/components/offline-notice';
import { SemesterPrompt } from '@/components/semester-prompt';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { displayNameOf, useSession } from '@/lib/auth';
import { pendingCheckIns } from '@/lib/attendance';
import { useAssessments, useAttendance, useRecordAttendance, useSchedule } from '@/lib/data';
import { upcomingAssessments } from '@/lib/grades';
import { useStudySessions, useToggleStudyDone } from '@/lib/study';
import { formatDuration, studyTimeRange } from '@/lib/study-format';
import { greetingFor } from '@/lib/greeting';
import { addDays, cancellingPeriodOn, classStatus, classesOn, toISODate } from '@/lib/schedule';
import { spacing, useColors } from '@/theme';

function formatDue(iso: string, now: Date) {
  const due = new Date(iso);
  const days = Math.round((new Date(due).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000);
  const time = due.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (days === 0) return `Today ${time}`;
  if (days === 1) return `Tomorrow ${time}`;
  return due.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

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
  const { data: assessments = [] } = useAssessments();
  const { data: studySessions = [] } = useStudySessions();
  const toggleStudy = useToggleStudyDone();
  const colors = useColors();
  const studyToday = studySessions.filter((item) => item.study_date === toISODate(now));
  const courseIds = new Set(schedule.courses.map((course) => course.id));
  const upcoming = upcomingAssessments(
    assessments.filter((item) => courseIds.has(item.course_id)),
    now,
    7,
  );

  return (
    <Screen refreshable>
      <OfflineNotice error={schedule.error} />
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
          <CoachCard />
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
          {studyToday.length > 0 ? (
            <ListSection header="Study today" footer="Tap a session to mark it done.">
              {studyToday.map((item) => (
                <ListRow
                  key={item.id}
                  title={item.topic}
                  subtitle={`${studyTimeRange(item.start_time, item.duration_minutes)} · ${formatDuration(item.duration_minutes)}${
                    item.tasks ? ` · ${item.tasks}` : ''
                  }`}
                  leading={
                    <SymbolView
                      name={item.done ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' } : { ios: 'circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' }}
                      size={22}
                      tintColor={item.done ? colors.success : colors.tertiaryLabel}
                    />
                  }
                  onPress={() => toggleStudy.mutate(item)}
                />
              ))}
            </ListSection>
          ) : null}
          {upcoming.length > 0 ? (
            <ListSection header="Coming up">
              {upcoming.map((item) => {
                const course = schedule.courses.find((c) => c.id === item.course_id);
                return (
                  <ListRow
                    key={item.id}
                    title={item.title}
                    subtitle={course?.name}
                    value={formatDue(item.due_at!, now)}
                    chevron
                    onPress={() => router.push({ pathname: '/assessment-form', params: { id: item.id } })}
                  />
                );
              })}
            </ListSection>
          ) : null}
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
