import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Switch, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { HeaderButton } from '@/components/ui/header-button';
import { ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { makeStudyPlan } from '@/lib/api';
import { useAssessments } from '@/lib/data';
import { parseISODate } from '@/lib/schedule';
import { useSavePlan, useStudySessions, type StudyPlan } from '@/lib/study';
import { formatDuration, groupByDate, studyTimeRange } from '@/lib/study-format';
import { spacing, useColors } from '@/theme';

function dayLabel(iso: string) {
  return parseISODate(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}

export default function StudyPlanScreen() {
  const { assessmentId } = useLocalSearchParams<{ assessmentId: string }>();
  const colors = useColors();
  const { data: assessments = [] } = useAssessments();
  const { data: existing = [] } = useStudySessions();
  const exam = assessments.find((item) => item.id === assessmentId);
  const save = useSavePlan();

  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [excluded, setExcluded] = useState<Set<number>>(new Set());
  const [attempt, setAttempt] = useState(0);

  const alreadyPlanned = existing.filter((session) => session.assessment_id === assessmentId).length;

  useEffect(() => {
    let cancelled = false;
    makeStudyPlan(assessmentId)
      .then((result) => {
        if (cancelled) return;
        setPlan(result);
        setExcluded(new Set());
      })
      .catch((failure: Error) => !cancelled && setError(failure.message));
    return () => {
      cancelled = true;
    };
  }, [assessmentId, attempt]);

  function retry() {
    setPlan(null);
    setError(null);
    setAttempt((value) => value + 1);
  }

  function handleSave() {
    if (!plan) return;
    const sessions = plan.sessions.filter((_, index) => !excluded.has(index));
    save.mutate(
      { plan, sessions },
      {
        onSuccess: () => router.back(),
        onError: (failure) => Alert.alert('Could not save the plan', failure.message),
      },
    );
  }

  const indexed = plan?.sessions.map((session, index) => ({ session, index })) ?? [];

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: 'Study Plan',
          headerLeft: () => <HeaderButton title="Cancel" onPress={() => router.back()} />,
          headerRight: plan
            ? () => <HeaderButton title="Add to Calendar" bold loading={save.isPending} onPress={handleSave} />
            : undefined,
        }}
      />

      {!plan && !error ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.secondaryLabel} />
          <Text variant="headline">Planning for {exam?.title ?? 'your exam'}…</Text>
          <Text variant="subheadline" color="secondaryLabel" style={styles.centerText}>
            Fitting study sessions around your classes using your course files. This takes about 20 seconds.
          </Text>
        </View>
      ) : null}

      {error ? (
        <View style={styles.center}>
          <Text variant="headline">No plan yet</Text>
          <Text color="secondaryLabel" style={styles.centerText}>
            {error}
          </Text>
          <Button title="Try Again" onPress={retry} />
        </View>
      ) : null}

      {plan ? (
        <>
          <ListSection
            header={exam ? `${exam.title}` : undefined}
            footer={alreadyPlanned > 0 ? `Saving replaces the ${alreadyPlanned} study sessions already planned for this exam.` : undefined}>
            <Text variant="subheadline" style={styles.summary}>
              {plan.summary}
            </Text>
          </ListSection>
          {groupByDate(indexed, (entry) => entry.session.date).map((group) => (
            <ListSection key={group.date} header={dayLabel(group.date)}>
              {group.items.map(({ session, index }) => (
                <ListRow
                  key={index}
                  title={session.topic}
                  subtitle={`${studyTimeRange(session.start_time, session.duration_minutes)} · ${formatDuration(session.duration_minutes)}${
                    session.tasks ? ` · ${session.tasks}` : ''
                  }`}
                  accessory={
                    <Switch
                      value={!excluded.has(index)}
                      trackColor={{ true: colors.success }}
                      onValueChange={(on) =>
                        setExcluded((current) => {
                          const next = new Set(current);
                          if (on) next.delete(index);
                          else next.add(index);
                          return next;
                        })
                      }
                    />
                  }
                />
              ))}
            </ListSection>
          ))}
          <Button title="Make a Different Plan" variant="plain" onPress={retry} />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxl * 2,
  },
  centerText: {
    textAlign: 'center',
  },
  summary: {
    padding: spacing.lg,
  },
});
