import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert } from 'react-native';

import { FileSection } from '@/components/file-section';
import { EmptyState } from '@/components/ui/empty-state';
import { HeaderButton } from '@/components/ui/header-button';
import { ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { absenceCount, attendanceLevel, attendanceMessage, type AttendanceRecord } from '@/lib/attendance';
import {
  useAssessments,
  useAttendance,
  useClearAttendance,
  useGradeComponents,
  useRecordAttendance,
  useSchedule,
  useProfile,
} from '@/lib/data';
import {
  componentScore,
  courseGrade,
  formatScore,
  letterFor,
  effectiveLetterScale,
  requiredScore,
} from '@/lib/grades';
import { useFiles } from '@/lib/files';
import { formatTime, parseISODate, weekdayName } from '@/lib/schedule';

const LEVEL_COLOR = { ok: 'label', warning: 'warning', danger: 'destructive', barred: 'destructive' } as const;
const RECENT_RECORDS = 10;

function formatDay(iso: string) {
  return parseISODate(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export default function CourseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { courses, sessions } = useSchedule();
  const course = courses.find((item) => item.id === id);
  const { data: records = [] } = useAttendance();
  const recordAttendance = useRecordAttendance();
  const clearAttendance = useClearAttendance();
  const { data: allComponents = [] } = useGradeComponents();
  const { data: assessments = [] } = useAssessments();
  const { data: profile } = useProfile();
  const { data: files = [] } = useFiles();

  if (!course) {
    return (
      <Screen refreshable>
        <Stack.Screen options={{ title: 'Course' }} />
        <EmptyState
          symbol={{ ios: 'questionmark.folder', android: 'folder_off', web: 'folder_off' }}
          title="Course not found"
          message="It may have been deleted."
        />
      </Screen>
    );
  }

  const courseSessions = sessions.filter((session) => session.course_id === course.id);
  const courseRecords = records.filter((record) => record.course_id === course.id);
  const absences = absenceCount(records, course.id);
  const level = attendanceLevel(absences, course.absence_limit);

  const components = allComponents.filter((component) => component.course_id === course.id);
  const grade = courseGrade(components, assessments);
  const scale = effectiveLetterScale(course.letter_scale, profile?.letter_scale);
  const remainingWeight = grade.totalWeight - grade.gradedWeight;
  const targets = scale
    .filter((entry) => entry.points > 0)
    .map((entry) => ({ entry, requirement: requiredScore(grade, entry.min) }));
  const outOfReach = targets.filter((target) => target.requirement.status === 'impossible');

  function editRecord(record: AttendanceRecord) {
    const onError = (error: Error) => Alert.alert('Could not update attendance', error.message);
    const { course_id, session_id, occurred_on } = record;
    Alert.alert(formatDay(record.occurred_on), 'Change your answer for this class.', [
      { text: 'Attended', onPress: () => recordAttendance.mutate({ course_id, session_id, occurred_on, status: 'attended' }, { onError }) },
      { text: 'Missed', onPress: () => recordAttendance.mutate({ course_id, session_id, occurred_on, status: 'absent' }, { onError }) },
      { text: 'Remove Answer', style: 'destructive', onPress: () => clearAttendance.mutate(record.id, { onError }) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <Screen refreshable>
      <Stack.Screen
        options={{
          title: course.name,
          headerRight: () => (
            <HeaderButton
              title="Edit"
              onPress={() => router.push({ pathname: '/course-form', params: { id: course.id } })}
            />
          ),
        }}
      />
      <ListSection>
        <ListRow
          title="Import from Syllabus"
          chevron
          onPress={() =>
            router.push({ pathname: '/import-document', params: { kind: 'syllabus', courseId: course.id } })
          }
        />
      </ListSection>

      <ListSection header="Details">
        {course.code ? <ListRow title="Code" value={course.code} /> : null}
        {course.instructor ? <ListRow title="Instructor" value={course.instructor} /> : null}
        <ListRow title="Credits" value={course.credits?.toString() ?? '—'} />
        <ListRow title="Absence limit" value={String(course.absence_limit)} />
      </ListSection>

      <ListSection
        header="Grades"
        footer={
          components.length > 0 && Math.abs(grade.totalWeight - 100) > 0.01
            ? `Weights add up to ${formatScore(grade.totalWeight)}%, not 100%.`
            : undefined
        }>
        <ListRow
          title="Current grade"
          subtitle={
            grade.average === null
              ? 'Nothing graded yet'
              : `${formatScore(grade.gradedWeight)}% of the course graded`
          }
          value={grade.average === null ? '—' : `${formatScore(grade.average)} · ${letterFor(grade.average, scale).letter}`}
        />
        {components.map((component) => {
          const score = componentScore(component, assessments);
          return (
            <ListRow
              key={component.id}
              title={component.name}
              subtitle={`${formatScore(component.weight)}%`}
              value={score === null ? '—' : formatScore(score)}
              chevron
              onPress={() => router.push({ pathname: '/courses/component', params: { id: component.id } })}
            />
          );
        })}
        <ListRow
          title="Add Grade Part"
          onPress={() => router.push({ pathname: '/component-form', params: { courseId: course.id } })}
        />
        <ListRow
          title="Letter Scale"
          value={course.letter_scale ? 'Custom' : 'Default'}
          chevron
          onPress={() => router.push({ pathname: '/letter-scale', params: { courseId: course.id } })}
        />
      </ListSection>

      {grade.gradedWeight > 0 && remainingWeight > 0 ? (
        <ListSection
          header="What you need"
          footer={`Average needed on the remaining ${formatScore(remainingWeight)}% of the course.`}>
          {targets
            .filter((target) => target.requirement.status !== 'impossible')
            .map(({ entry, requirement }) => (
              <ListRow
                key={entry.letter}
                title={entry.letter}
                value={requirement.status === 'possible' ? formatScore(Math.ceil(requirement.score * 10) / 10) : 'Secured'}
              />
            ))}
          {outOfReach.length > 0 ? (
            <ListRow title="Out of reach" value={outOfReach.map((target) => target.entry.letter).join(', ')} />
          ) : null}
        </ListSection>
      ) : null}

      <ListSection header="Attendance" footer={attendanceMessage(absences, course.absence_limit)}>
        <ListRow
          title="Absences"
          value={`${absences} of ${course.absence_limit}`}
          accessory={
            level === 'ok' ? null : (
              <Text variant="subheadline" color={LEVEL_COLOR[level]} style={{ fontWeight: '600' }}>
                {level === 'barred' ? 'Limit reached' : level === 'danger' ? 'At risk' : 'Careful'}
              </Text>
            )
          }
        />
        {courseRecords.slice(0, RECENT_RECORDS).map((record) => (
          <ListRow
            key={record.id}
            title={formatDay(record.occurred_on)}
            value={record.status === 'attended' ? 'Attended' : 'Missed'}
            onPress={() => editRecord(record)}
          />
        ))}
      </ListSection>

      <ListSection header="Weekly schedule">
        {courseSessions.map((session) => (
          <ListRow
            key={session.id}
            title={weekdayName(session.weekday)}
            subtitle={[`${formatTime(session.start_time)}–${formatTime(session.end_time)}`, session.label, session.room]
              .filter(Boolean)
              .join(' · ')}
            chevron
            onPress={() =>
              router.push({ pathname: '/session-form', params: { courseId: course.id, id: session.id } })
            }
          />
        ))}
        <ListRow
          title="Add Class Time"
          onPress={() => router.push({ pathname: '/session-form', params: { courseId: course.id } })}
        />
      </ListSection>

      <FileSection
        header="Files"
        footer="Slides, PDFs and photos. Searchable files can be used by the assistant."
        files={files.filter((file) => file.course_id === course.id)}
        courseId={course.id}
        courses={courses}
      />
    </Screen>
  );
}
