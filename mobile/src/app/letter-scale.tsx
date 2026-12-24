import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, TextInput, View } from 'react-native';

import { HeaderButton } from '@/components/ui/header-button';
import { ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { useProfile, useSaveCourse, useSchedule, useUpdateProfile } from '@/lib/data';
import {
  DEFAULT_LETTER_SCALE,
  formatScore,
  letterScaleProblem,
  parseLetterScale,
  US_LETTER_SCALE,
  type LetterGrade,
} from '@/lib/grades';
import { parseDecimal } from '@/lib/numbers';
import { spacing, typography, useColors } from '@/theme';

type Row = { letter: string; min: string; points: string };

const toRows = (scale: LetterGrade[]): Row[] =>
  scale.map((grade) => ({ letter: grade.letter, min: formatScore(grade.min), points: grade.points.toFixed(2) }));

function toScale(rows: Row[]): LetterGrade[] | null {
  const scale = rows.map((row) => ({ letter: row.letter.trim(), min: parseDecimal(row.min), points: parseDecimal(row.points) }));
  if (scale.some((grade) => grade.min === undefined || grade.points === undefined)) return null;
  return (scale as LetterGrade[]).sort((a, b) => b.min - a.min);
}

/** Edits the default letter scale, or one course's scale when a courseId is given. */
export default function LetterScaleScreen() {
  const { courseId } = useLocalSearchParams<{ courseId?: string }>();
  const colors = useColors();
  const { data: profile } = useProfile();
  const { courses } = useSchedule();
  const course = courses.find((item) => item.id === courseId);
  const updateProfile = useUpdateProfile();
  const saveCourse = useSaveCourse();

  const defaultScale = parseLetterScale(profile?.letter_scale ?? null);
  const initial = course?.letter_scale ? parseLetterScale(course.letter_scale) : defaultScale;
  const [rows, setRows] = useState<Row[]>(toRows(initial));

  const scale = toScale(rows);
  const problem = scale ? letterScaleProblem(scale) : 'Minimum and points must be numbers.';

  function update(index: number, field: keyof Row, value: string) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }

  function save(next: LetterGrade[] | null) {
    const onError = (error: Error) => Alert.alert('Could not save', error.message);
    const onSuccess = () => router.back();
    if (course) {
      const { id, semester_id, name, code, instructor, credits, absence_limit, color } = course;
      saveCourse.mutate(
        { id, semester_id, name, code, instructor, credits, absence_limit, color, letter_scale: next },
        { onSuccess, onError },
      );
    } else if (next) {
      updateProfile.mutate({ letter_scale: next }, { onSuccess, onError });
    }
  }

  const inputStyle = [typography.body, styles.input, { color: colors.label, backgroundColor: colors.fill }];

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: course ? `${course.name} Scale` : 'Letter Scale',
          headerLeft: () => <HeaderButton title="Cancel" onPress={() => router.back()} />,
          headerRight: () => (
            <HeaderButton
              title="Save"
              bold
              disabled={!!problem}
              loading={updateProfile.isPending || saveCourse.isPending}
              onPress={() => save(scale)}
            />
          ),
        }}
      />

      <ListSection
        header="Letter · minimum score · points"
        footer={problem ?? (course ? 'Only this course uses this scale.' : 'New courses use this scale unless you change theirs.')}>
        {rows.map((row, index) => (
          <View key={index} style={styles.row}>
            <TextInput
              value={row.letter}
              onChangeText={(value) => update(index, 'letter', value)}
              autoCapitalize="characters"
              accessibilityLabel={`Letter ${index + 1}`}
              style={[...inputStyle, styles.letter]}
            />
            <TextInput
              value={row.min}
              onChangeText={(value) => update(index, 'min', value)}
              keyboardType="decimal-pad"
              accessibilityLabel={`Minimum score for ${row.letter}`}
              style={inputStyle}
            />
            <TextInput
              value={row.points}
              onChangeText={(value) => update(index, 'points', value)}
              keyboardType="decimal-pad"
              accessibilityLabel={`Points for ${row.letter}`}
              style={inputStyle}
            />
            <HeaderButton title="−" onPress={() => setRows((current) => current.filter((_, i) => i !== index))} />
          </View>
        ))}
        <ListRow title="Add Letter" onPress={() => setRows((current) => [...current, { letter: '', min: '', points: '' }])} />
      </ListSection>

      <ListSection header="Start from">
        <ListRow title="AA – FF (Turkish universities)" onPress={() => setRows(toRows(DEFAULT_LETTER_SCALE))} />
        <ListRow title="A – F with +/− (US style)" onPress={() => setRows(toRows(US_LETTER_SCALE))} />
        {course ? <ListRow title="Use my default scale" onPress={() => save(null)} /> : null}
      </ListSection>

      <Text variant="footnote" color="secondaryLabel" style={styles.note}>
        A score at or above a letter&apos;s minimum earns that letter. Points feed the GPA.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  input: {
    flex: 1,
    minHeight: 36,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    textAlign: 'center',
  },
  letter: {
    flex: 0.8,
  },
  note: {
    paddingHorizontal: spacing.lg,
  },
});
