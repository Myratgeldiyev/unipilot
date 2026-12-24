import { router, Stack, useLocalSearchParams } from 'expo-router';

import { EmptyState } from '@/components/ui/empty-state';
import { HeaderButton } from '@/components/ui/header-button';
import { ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { useSchedule } from '@/lib/data';
import { formatTime, weekdayName } from '@/lib/schedule';

export default function CourseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { courses, sessions } = useSchedule();
  const course = courses.find((item) => item.id === id);

  if (!course) {
    return (
      <Screen>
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

  return (
    <Screen>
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
      <ListSection header="Details">
        {course.code ? <ListRow title="Code" value={course.code} /> : null}
        {course.instructor ? <ListRow title="Instructor" value={course.instructor} /> : null}
        <ListRow title="Credits" value={course.credits?.toString() ?? '—'} />
        <ListRow title="Absence limit" value={String(course.absence_limit)} />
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
    </Screen>
  );
}
