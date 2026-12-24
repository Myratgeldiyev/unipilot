import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ClassRow } from '@/components/class-row';
import { OfflineNotice } from '@/components/offline-notice';
import { SemesterPrompt } from '@/components/semester-prompt';
import { HeaderButton } from '@/components/ui/header-button';
import { ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { useAssessments, useSchedule } from '@/lib/data';
import { useStudySessions } from '@/lib/study';
import { studyTimeRange } from '@/lib/study-format';
import { addDays, classesOn, periodsOn, startOfWeek, toISODate, weekDates } from '@/lib/schedule';
import { spacing } from '@/theme';

function weekLabel(monday: Date) {
  const sunday = addDays(monday, 6);
  const format = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${format(monday)} – ${format(sunday)}`;
}

export default function CalendarScreen() {
  const schedule = useSchedule();
  const { data: assessments = [] } = useAssessments();
  const { data: studySessions = [] } = useStudySessions();
  const [anchor, setAnchor] = useState(() => startOfWeek(new Date()));
  const todayISO = toISODate(new Date());
  const isCurrentWeek = toISODate(anchor) === toISODate(startOfWeek(new Date()));

  if (schedule.isLoading) return <Screen>{null}</Screen>;
  if (!schedule.semester) {
    return (
      <Screen refreshable>
      <OfflineNotice error={schedule.error} />
        <SemesterPrompt />
      </Screen>
    );
  }

  return (
    <Screen refreshable>
      <View style={styles.weekBar}>
        <HeaderButton title="‹ Prev" onPress={() => setAnchor(addDays(anchor, -7))} />
        <View style={styles.weekTitle}>
          <Text variant="headline">{weekLabel(anchor)}</Text>
          {!isCurrentWeek ? (
            <HeaderButton title="This week" onPress={() => setAnchor(startOfWeek(new Date()))} />
          ) : null}
        </View>
        <HeaderButton title="Next ›" onPress={() => setAnchor(addDays(anchor, 7))} />
      </View>

      {weekDates(anchor).map((day) => {
        const iso = toISODate(day);
        const classes = classesOn(day, schedule);
        const due = assessments.filter((item) => item.due_at && toISODate(new Date(item.due_at)) === iso);
        const study = studySessions.filter((item) => item.study_date === iso);
        const periods = periodsOn(iso, schedule.periods);
        const header = `${day.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}${
          iso === todayISO ? ' · Today' : ''
        }`;

        return (
          <ListSection key={iso} header={header} footer={periods.map((period) => period.name).join(' · ') || undefined}>
            {due.map((item) => (
              <ListRow
                key={item.id}
                title={item.title}
                subtitle={`${item.kind === 'exam' ? 'Exam' : 'Due'} · ${
                  schedule.courses.find((course) => course.id === item.course_id)?.name ?? ''
                }`}
                value={new Date(item.due_at!).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                chevron
                onPress={() => router.push({ pathname: '/assessment-form', params: { id: item.id } })}
              />
            ))}
            {study.map((item) => (
              <ListRow
                key={item.id}
                title={`Study: ${item.topic}`}
                subtitle={schedule.courses.find((course) => course.id === item.course_id)?.name}
                value={`${studyTimeRange(item.start_time, item.duration_minutes)}${item.done ? ' ✓' : ''}`}
              />
            ))}
            {classes.length > 0 ? (
              classes.map((occurrence) => <ClassRow key={occurrence.session.id} occurrence={occurrence} />)
            ) : due.length > 0 || study.length > 0 ? null : (
              <Text color="secondaryLabel" style={styles.none}>
                No classes
              </Text>
            )}
          </ListSection>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  weekBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weekTitle: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  none: {
    padding: spacing.lg,
  },
});
