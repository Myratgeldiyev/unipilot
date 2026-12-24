import { router, Stack, useLocalSearchParams } from 'expo-router';

import { EmptyState } from '@/components/ui/empty-state';
import { HeaderButton } from '@/components/ui/header-button';
import { ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { useAssessments, useGradeComponents, useProfile, useSchedule } from '@/lib/data';
import {
  assessmentKindFor,
  componentScore,
  COMPONENT_KINDS,
  formatScore,
  isSingleScoreKind,
  letterFor,
  effectiveLetterScale,
} from '@/lib/grades';

function formatDue(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const ITEM_NOUN = { exam: 'Exam', homework: 'Homework', project: 'Project', lab: 'Lab', quiz: 'Quiz', other: 'Item' };

export default function ComponentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: components = [] } = useGradeComponents();
  const { data: assessments = [] } = useAssessments();
  const { courses } = useSchedule();
  const { data: profile } = useProfile();
  const component = components.find((item) => item.id === id);
  const course = courses.find((item) => item.id === component?.course_id);

  if (!component) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Grade' }} />
        <EmptyState
          symbol={{ ios: 'questionmark.folder', android: 'folder_off', web: 'folder_off' }}
          title="Not found"
          message="This grade component may have been deleted."
        />
      </Screen>
    );
  }

  const items = assessments.filter((item) => item.component_id === component.id);
  const score = componentScore(component, assessments);
  const scale = effectiveLetterScale(course?.letter_scale ?? null, profile?.letter_scale);
  const single = isSingleScoreKind(component.kind);
  const noun = ITEM_NOUN[assessmentKindFor(component.kind)];
  const kindLabel = COMPONENT_KINDS.find((kind) => kind.value === component.kind)?.label;

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: component.name,
          headerLargeTitleEnabled: false,
          headerRight: () => (
            <HeaderButton
              title="Edit"
              onPress={() => router.push({ pathname: '/component-form', params: { id: component.id } })}
            />
          ),
        }}
      />
      <ListSection footer={single ? 'Enter the score your instructor gives for this part.' : undefined}>
        <ListRow title="Type" value={kindLabel} />
        <ListRow title="Weight" value={`${formatScore(component.weight)}%`} />
        <ListRow
          title="Score"
          value={score === null ? 'Not graded' : `${formatScore(score)} · ${letterFor(score, scale).letter}`}
          chevron={single || items.length === 0}
          onPress={
            single || items.length === 0
              ? () => router.push({ pathname: '/component-form', params: { id: component.id } })
              : undefined
          }
        />
      </ListSection>

      {single ? null : (
        <ListSection
          header={`${noun} items`}
          footer={
            items.length > 0
              ? 'The score is the average of the graded items. A makeup replaces the exam it is linked to.'
              : `Add each ${noun.toLowerCase()} to track its date and score. Or tap Score to enter one total.`
          }>
          {items.map((item) => (
            <ListRow
              key={item.id}
              title={item.title}
              subtitle={[
                item.due_at ? formatDue(item.due_at) : null,
                item.replaces_assessment_id ? 'Makeup' : null,
                item.score === null && item.submitted ? 'Submitted' : null,
              ]
                .filter(Boolean)
                .join(' · ') || undefined}
              value={item.score === null ? '—' : `${formatScore(item.score)}/${formatScore(item.max_score)}`}
              chevron
              onPress={() => router.push({ pathname: '/assessment-form', params: { id: item.id } })}
            />
          ))}
          <ListRow
            title={`Add ${noun}`}
            onPress={() => router.push({ pathname: '/assessment-form', params: { componentId: component.id } })}
          />
        </ListSection>
      )}
    </Screen>
  );
}
