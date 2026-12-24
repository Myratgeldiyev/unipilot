import { router, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { FileSection } from '@/components/file-section';
import { OfflineNotice } from '@/components/offline-notice';
import { SemesterPrompt } from '@/components/semester-prompt';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { HeaderButton } from '@/components/ui/header-button';
import { ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { absenceCount } from '@/lib/attendance';
import { useFiles } from '@/lib/files';
import { useAssessments, useAttendance, useGradeComponents, useProfile, useSchedule } from '@/lib/data';
import { courseGrade, effectiveLetterScale, semesterGpa } from '@/lib/grades';
import { DEFAULT_COURSE_COLOR } from '@/theme';

export default function CoursesScreen() {
  const { semester, courses, sessions, isLoading, error } = useSchedule();
  const { data: records = [] } = useAttendance();
  const { data: files = [] } = useFiles();
  const { data: components = [] } = useGradeComponents();
  const { data: assessments = [] } = useAssessments();
  const { data: profile } = useProfile();
  const gpa = semesterGpa(
    courses.map((course) => ({
      credits: course.credits,
      average: courseGrade(components.filter((c) => c.course_id === course.id), assessments).average,
      scale: effectiveLetterScale(course.letter_scale, profile?.letter_scale),
    })),
  );

  return (
    <Screen refreshable>
      <OfflineNotice error={error} />
      <Stack.Screen
        options={{
          headerRight: semester
            ? () => <HeaderButton title="Add" bold onPress={() => router.push('/course-form')} />
            : undefined,
          headerLeft: semester
            ? () => (
                <HeaderButton
                  title="Import"
                  onPress={() => router.push({ pathname: '/import-document', params: { kind: 'schedule' } })}
                />
              )
            : undefined,
        }}
      />
      {isLoading ? null : !semester ? (
        <SemesterPrompt />
      ) : courses.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState
            symbol={{ ios: 'books.vertical', android: 'menu_book', web: 'menu_book' }}
            title="No courses yet"
            message="Add each course you take this semester, then its weekly class times."
          />
          <Button
            title="Import Schedule"
            onPress={() => router.push({ pathname: '/import-document', params: { kind: 'schedule' } })}
          />
          <Button title="Add Course Manually" variant="plain" onPress={() => router.push('/course-form')} />
        </View>
      ) : (
        <>
        <ListSection footer="Based on the work graded so far and each course's credits.">
          <ListRow title="Projected GPA" value={gpa === null ? '—' : gpa.toFixed(2)} />
        </ListSection>
        <ListSection header={semester.name}>
          {courses.map((course) => {
            const count = sessions.filter((session) => session.course_id === course.id).length;
            const absences = absenceCount(records, course.id);
            const subtitle = [
              course.code,
              count === 0 ? 'No class times yet' : `${count} class${count === 1 ? '' : 'es'} a week`,
              absences > 0 ? `${absences}/${course.absence_limit} absences` : null,
            ]
              .filter(Boolean)
              .join(' · ');
            return (
              <ListRow
                key={course.id}
                title={course.name}
                subtitle={subtitle}
                leading={<View style={[styles.dot, { backgroundColor: course.color ?? DEFAULT_COURSE_COLOR }]} />}
                chevron
                onPress={() => router.push({ pathname: '/courses/[id]', params: { id: course.id } })}
              />
            );
          })}
        </ListSection>
        <FileSection
          header="Unsorted files"
          footer="Upload here and UniPilot suggests the course it belongs to."
          files={files.filter((file) => file.course_id === null)}
          courseId={null}
          courses={courses}
        />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: {
    gap: 16,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
});
