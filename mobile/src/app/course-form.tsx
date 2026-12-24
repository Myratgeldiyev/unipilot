import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { ColorRow } from '@/components/ui/color-row';
import { HeaderButton } from '@/components/ui/header-button';
import { ListInputRow, ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { useDeleteCourse, useProfile, useSaveCourse, useSchedule } from '@/lib/data';
import { parseDecimal, parsePositiveInt } from '@/lib/numbers';
import { DEFAULT_COURSE_COLOR } from '@/theme';

export default function CourseFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { semester, courses } = useSchedule();
  const { data: profile } = useProfile();
  const existing = courses.find((course) => course.id === id);
  const save = useSaveCourse();
  const remove = useDeleteCourse();

  const [name, setName] = useState(existing?.name ?? '');
  const [code, setCode] = useState(existing?.code ?? '');
  const [instructor, setInstructor] = useState(existing?.instructor ?? '');
  const [credits, setCredits] = useState(existing?.credits?.toString() ?? '');
  const [absenceLimit, setAbsenceLimit] = useState(
    (existing?.absence_limit ?? profile?.default_absence_limit ?? 5).toString(),
  );
  const [color, setColor] = useState<string>(existing?.color ?? DEFAULT_COURSE_COLOR);

  const limit = parsePositiveInt(absenceLimit);
  const creditValue = credits.trim() ? parseDecimal(credits) : null;
  const valid = !!semester && name.trim().length > 0 && limit !== null && creditValue !== undefined;

  function handleSave() {
    if (!semester || limit === null || creditValue === undefined) return;
    save.mutate(
      {
        id: existing?.id,
        semester_id: semester.id,
        name: name.trim(),
        code: code.trim() || null,
        instructor: instructor.trim() || null,
        credits: creditValue,
        absence_limit: limit,
        color,
      },
      {
        onSuccess: () => router.back(),
        onError: (error) => Alert.alert('Could not save course', error.message),
      },
    );
  }

  function confirmDelete() {
    if (!existing) return;
    Alert.alert(`Delete ${existing.name}?`, 'Its class times, attendance and grades are deleted too.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          remove.mutate(existing, {
            onSuccess: () => router.dismissTo('/courses'),
            onError: (error) => Alert.alert('Could not delete course', error.message),
          }),
      },
    ]);
  }

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: existing ? 'Edit Course' : 'New Course',
          headerLeft: () => <HeaderButton title="Cancel" onPress={() => router.back()} />,
          headerRight: () => (
            <HeaderButton title="Save" bold disabled={!valid} loading={save.isPending} onPress={handleSave} />
          ),
        }}
      />
      <ListSection>
        <ListInputRow title="Name" value={name} onChangeText={setName} placeholder="Calculus I" autoFocus={!existing} />
        <ListInputRow title="Code" value={code} onChangeText={setCode} placeholder="MATH 101" autoCapitalize="characters" />
        <ListInputRow title="Instructor" value={instructor} onChangeText={setInstructor} placeholder="Optional" />
      </ListSection>
      <ListSection footer="Credits weight this course in your semester GPA.">
        <ListInputRow title="Credits" value={credits} onChangeText={setCredits} placeholder="e.g. 4" keyboardType="decimal-pad" />
      </ListSection>
      <ListSection footer="Reaching this many absences means you can't take the final.">
        <ListInputRow title="Absence limit" value={absenceLimit} onChangeText={setAbsenceLimit} keyboardType="number-pad" />
      </ListSection>
      <ListSection header="Color">
        <ColorRow value={color} onChange={setColor} />
      </ListSection>
      {existing ? (
        <ListSection>
          <ListRow title="Delete Course" destructive onPress={confirmDelete} />
        </ListSection>
      ) : null}
    </Screen>
  );
}
