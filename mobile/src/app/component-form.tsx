import { SymbolView } from 'expo-symbols';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { HeaderButton } from '@/components/ui/header-button';
import { ListInputRow, ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { useDeleteComponent, useGradeComponents, useSaveComponent } from '@/lib/data';
import { COMPONENT_KINDS, formatScore, type GradeComponentKind } from '@/lib/grades';
import { parseDecimal } from '@/lib/numbers';
import { useColors } from '@/theme';

export default function ComponentFormScreen() {
  const { id, courseId } = useLocalSearchParams<{ id?: string; courseId?: string }>();
  const colors = useColors();
  const { data: components = [] } = useGradeComponents();
  const existing = components.find((component) => component.id === id);
  const save = useSaveComponent();
  const remove = useDeleteComponent();

  const [name, setName] = useState(existing?.name ?? '');
  const [kind, setKind] = useState<GradeComponentKind>(existing?.kind ?? 'homework');
  const [weight, setWeight] = useState(existing ? formatScore(existing.weight) : '');
  const [score, setScore] = useState(existing?.score === null || !existing ? '' : formatScore(existing.score));

  const weightValue = parseDecimal(weight);
  const scoreValue = score.trim() ? parseDecimal(score) : null;
  const valid =
    name.trim().length > 0 &&
    weightValue !== undefined &&
    weightValue <= 100 &&
    scoreValue !== undefined &&
    (scoreValue === null || scoreValue <= 100);

  const targetCourseId = existing?.course_id ?? courseId;
  const siblings = components.filter((component) => component.course_id === targetCourseId);

  function handleSave() {
    if (!targetCourseId || weightValue === undefined || scoreValue === undefined) return;
    save.mutate(
      {
        id: existing?.id,
        course_id: targetCourseId,
        name: name.trim(),
        kind,
        weight: weightValue,
        score: scoreValue,
        position: existing?.position ?? siblings.length,
      },
      {
        onSuccess: () => router.back(),
        onError: (error) => Alert.alert('Could not save', error.message),
      },
    );
  }

  function confirmDelete() {
    if (!existing) return;
    Alert.alert(`Delete ${existing.name}?`, 'Its items and scores are deleted too.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          remove.mutate(existing.id, {
            onSuccess: () => router.dismissTo({ pathname: '/courses/[id]', params: { id: existing.course_id } }),
            onError: (error) => Alert.alert('Could not delete', error.message),
          }),
      },
    ]);
  }

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: existing ? 'Edit Grade Part' : 'New Grade Part',
          headerLeft: () => <HeaderButton title="Cancel" onPress={() => router.back()} />,
          headerRight: () => (
            <HeaderButton title="Save" bold disabled={!valid} loading={save.isPending} onPress={handleSave} />
          ),
        }}
      />
      <ListSection footer="Weight is this part's share of the course grade, in percent.">
        <ListInputRow title="Name" value={name} onChangeText={setName} placeholder="Homework" autoFocus={!existing} />
        <ListInputRow title="Weight %" value={weight} onChangeText={setWeight} placeholder="15" keyboardType="decimal-pad" />
      </ListSection>
      <ListSection footer="Out of 100. Leave empty until graded. If this part has items, their average is used instead.">
        <ListInputRow title="Score" value={score} onChangeText={setScore} placeholder="Not graded" keyboardType="decimal-pad" />
      </ListSection>
      <ListSection header="Type">
        {COMPONENT_KINDS.map((option) => (
          <ListRow
            key={option.value}
            title={option.label}
            onPress={() => {
              setKind(option.value);
              if (!name.trim()) setName(option.label);
            }}
            accessory={
              option.value === kind ? (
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
      {existing ? (
        <ListSection>
          <ListRow title="Delete Grade Part" destructive onPress={confirmDelete} />
        </ListSection>
      ) : null}
    </Screen>
  );
}
