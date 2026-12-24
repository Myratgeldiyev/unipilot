import { SymbolView } from 'expo-symbols';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch } from 'react-native';

import { DateTimeRow } from '@/components/ui/date-time-row';
import { HeaderButton } from '@/components/ui/header-button';
import { ListInputRow, ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { useAssessments, useDeleteAssessment, useGradeComponents, useSaveAssessment } from '@/lib/data';
import { assessmentKindFor, formatScore } from '@/lib/grades';
import { parseDecimal } from '@/lib/numbers';
import { useColors } from '@/theme';

function defaultDue() {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  date.setHours(23, 59, 0, 0);
  return date;
}

export default function AssessmentFormScreen() {
  const { id, componentId } = useLocalSearchParams<{ id?: string; componentId?: string }>();
  const colors = useColors();
  const { data: assessments = [] } = useAssessments();
  const { data: components = [] } = useGradeComponents();
  const existing = assessments.find((item) => item.id === id);
  const component = components.find((item) => item.id === (existing?.component_id ?? componentId));
  const save = useSaveAssessment();
  const remove = useDeleteAssessment();

  const kind = existing?.kind ?? (component ? assessmentKindFor(component.kind) : 'other');
  const isExam = kind === 'exam';
  const siblings = assessments.filter((item) => item.component_id === component?.id && item.id !== existing?.id);

  const [title, setTitle] = useState(
    existing?.title ?? (component ? `${component.name} ${siblings.length + 1}` : ''),
  );
  const [hasDue, setHasDue] = useState(existing ? existing.due_at !== null : true);
  const [due, setDue] = useState(existing?.due_at ? new Date(existing.due_at) : defaultDue());
  const [location, setLocation] = useState(existing?.location ?? '');
  const [submitted, setSubmitted] = useState(existing?.submitted ?? false);
  const [score, setScore] = useState(existing?.score === null || !existing ? '' : formatScore(existing.score));
  const [maxScore, setMaxScore] = useState(existing ? formatScore(existing.max_score) : '100');
  const [replaces, setReplaces] = useState<string | null>(existing?.replaces_assessment_id ?? null);

  const scoreValue = score.trim() ? parseDecimal(score) : null;
  const maxValue = parseDecimal(maxScore);
  const valid =
    !!component &&
    title.trim().length > 0 &&
    maxValue !== undefined &&
    maxValue > 0 &&
    scoreValue !== undefined &&
    (scoreValue === null || scoreValue <= maxValue);

  function handleSave() {
    if (!component || maxValue === undefined || scoreValue === undefined) return;
    save.mutate(
      {
        id: existing?.id,
        course_id: component.course_id,
        component_id: component.id,
        kind,
        title: title.trim(),
        due_at: hasDue ? due.toISOString() : null,
        location: location.trim() || null,
        submitted: submitted || scoreValue !== null,
        score: scoreValue,
        max_score: maxValue,
        replaces_assessment_id: isExam ? replaces : null,
      },
      {
        onSuccess: () => router.back(),
        onError: (error) => Alert.alert('Could not save', error.message),
      },
    );
  }

  function confirmDelete() {
    if (!existing) return;
    Alert.alert(`Delete ${existing.title}?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          remove.mutate(existing.id, {
            onSuccess: () => router.back(),
            onError: (error) => Alert.alert('Could not delete', error.message),
          }),
      },
    ]);
  }

  const switchColors = { true: colors.success };

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: existing ? 'Edit Item' : `New ${isExam ? 'Exam' : 'Item'}`,
          headerLeft: () => <HeaderButton title="Cancel" onPress={() => router.back()} />,
          headerRight: () => (
            <HeaderButton title="Save" bold disabled={!valid} loading={save.isPending} onPress={handleSave} />
          ),
        }}
      />
      <ListSection>
        <ListInputRow title="Title" value={title} onChangeText={setTitle} placeholder="Homework 1" />
        {isExam ? (
          <ListInputRow title="Location" value={location} onChangeText={setLocation} placeholder="Optional" />
        ) : null}
      </ListSection>

      <ListSection header={isExam ? 'Exam date' : 'Due date'}>
        <ListRow
          title={isExam ? 'Scheduled' : 'Has a due date'}
          accessory={<Switch value={hasDue} onValueChange={setHasDue} trackColor={switchColors} />}
        />
        {hasDue ? <DateTimeRow title="Date" mode="date" value={due} onChange={setDue} /> : null}
        {hasDue ? <DateTimeRow title="Time" mode="time" value={due} onChange={setDue} /> : null}
      </ListSection>

      <ListSection header="Result" footer="Leave the score empty until it's graded.">
        {isExam ? null : (
          <ListRow
            title="Submitted"
            accessory={<Switch value={submitted} onValueChange={setSubmitted} trackColor={switchColors} />}
          />
        )}
        <ListInputRow title="Score" value={score} onChangeText={setScore} placeholder="Not graded" keyboardType="decimal-pad" />
        <ListInputRow title="Out of" value={maxScore} onChangeText={setMaxScore} keyboardType="decimal-pad" />
      </ListSection>

      {isExam && siblings.length > 0 ? (
        <ListSection header="Makeup for" footer="A makeup exam's score replaces the exam it is linked to.">
          {[{ id: null, title: 'Not a makeup' }, ...siblings].map((option) => (
            <ListRow
              key={option.id ?? 'none'}
              title={option.title}
              onPress={() => setReplaces(option.id)}
              accessory={
                option.id === replaces ? (
                  <SymbolView
                    name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                    size={16}
                    weight="semibold"
                    tintColor={colors.tint}
                  />
                ) : null
              }
            />
          ))}
        </ListSection>
      ) : null}

      {existing && isExam && existing.due_at && new Date(existing.due_at) > new Date() ? (
        <ListSection footer="UniPilot plans daily study sessions around your classes, using your course files.">
          <ListRow
            title="Make a Study Plan"
            chevron
            onPress={() => router.push({ pathname: '/study-plan', params: { assessmentId: existing.id } })}
          />
        </ListSection>
      ) : null}

      {existing ? (
        <ListSection>
          <ListRow title="Delete Item" destructive onPress={confirmDelete} />
        </ListSection>
      ) : null}
    </Screen>
  );
}
