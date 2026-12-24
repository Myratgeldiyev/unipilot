import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Switch, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { HeaderButton } from '@/components/ui/header-button';
import { ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { extractDocument, type PickedFile } from '@/lib/api';
import { useAssessments, useSchedule } from '@/lib/data';
import {
  newAssessments,
  planCalendarImport,
  planScheduleImport,
  planSyllabusImport,
  type CalendarPlan,
  type CoursePlan,
  type DocumentKind,
  type SyllabusPlan,
} from '@/lib/document-import';
import { formatScore } from '@/lib/grades';
import { applyCalendar, applySchedule, applySyllabus } from '@/lib/import-apply';
import { formatTime, parseISODate, weekdayName } from '@/lib/schedule';
import { spacing, useColors } from '@/theme';

const COPY: Record<DocumentKind, { title: string; noun: string; help: string }> = {
  schedule: {
    title: 'Import Schedule',
    noun: 'schedule',
    help: 'Take a photo or screenshot of your weekly class schedule, or pick its PDF. You can review everything before it is saved.',
  },
  syllabus: {
    title: 'Import Syllabus',
    noun: 'syllabus',
    help: 'Pick the syllabus PDF or a photo of it. UniPilot reads the grading breakdown, exam dates and deadlines.',
  },
  academic_calendar: {
    title: 'Import Calendar',
    noun: 'academic calendar',
    help: "Pick your university's academic calendar. UniPilot finds the semester dates, holidays, breaks and exam weeks.",
  },
};

function formatDate(iso: string) {
  return parseISODate(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDue(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'No date';
}

type Plan =
  | { kind: 'schedule'; plans: CoursePlan[]; notes: string | null }
  | { kind: 'syllabus'; plan: SyllabusPlan; notes: string | null }
  | { kind: 'academic_calendar'; plan: CalendarPlan; notes: string | null };

export default function ImportDocumentScreen() {
  const { kind, courseId } = useLocalSearchParams<{ kind: DocumentKind; courseId?: string }>();
  const copy = COPY[kind] ?? COPY.schedule;
  const colors = useColors();
  const schedule = useSchedule();
  const { data: assessments = [] } = useAssessments();
  const course = schedule.courses.find((item) => item.id === courseId);

  const [step, setStep] = useState<'pick' | 'reading' | 'review'>('pick');
  const [plan, setPlan] = useState<Plan | null>(null);
  const [saving, setSaving] = useState(false);
  // Which rows the user keeps; everything starts selected.
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [options, setOptions] = useState({ components: true, credits: true, limit: true, dates: true });

  const include = (key: string) => !excluded.has(key);
  const toggle = (key: string) =>
    setExcluded((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  async function read(file: PickedFile) {
    setStep('reading');
    try {
      if (kind === 'schedule') {
        const data = await extractDocument('schedule', file);
        setPlan({ kind, plans: planScheduleImport(data, schedule.courses, schedule.sessions), notes: data.notes });
      } else if (kind === 'syllabus') {
        const data = await extractDocument('syllabus', file);
        setPlan({ kind, plan: planSyllabusImport(data), notes: data.notes });
      } else {
        const data = await extractDocument('academic_calendar', file);
        setPlan({ kind, plan: planCalendarImport(data, schedule.periods), notes: data.notes });
      }
      setExcluded(new Set());
      setStep('review');
    } catch (error) {
      setStep('pick');
      Alert.alert(`Could not read the ${copy.noun}`, (error as Error).message);
    }
  }

  async function takePhoto() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Camera access is off', 'Allow camera access for UniPilot in the Settings app.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
    const asset = result.assets?.[0];
    if (!result.canceled && asset) read({ uri: asset.uri, name: 'photo.jpg', mimeType: 'image/jpeg' });
  }

  async function choosePhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      // Converts HEIC photos to JPEG, which the AI can read.
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    const asset = result.assets?.[0];
    if (!result.canceled && asset) {
      const mimeType = asset.mimeType && asset.mimeType !== 'image/heic' ? asset.mimeType : 'image/jpeg';
      read({ uri: asset.uri, name: asset.fileName ?? 'image.jpg', mimeType });
    }
  }

  async function choosePdf() {
    const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    const asset = result.assets?.[0];
    if (!result.canceled && asset) read({ uri: asset.uri, name: asset.name, mimeType: 'application/pdf' });
  }

  async function save() {
    if (!plan) return;
    setSaving(true);
    try {
      if (plan.kind === 'schedule') {
        if (!schedule.semester) throw new Error('Set up your semester first.');
        const chosen = plan.plans.filter((item, index) => include(`course-${index}`));
        await applySchedule(schedule.semester.id, chosen, schedule.courses.length);
      } else if (plan.kind === 'syllabus') {
        if (!course) throw new Error('Course not found.');
        const items = newAssessments(plan.plan.assessments, assessments.filter((a) => a.course_id === course.id));
        await applySyllabus(course, plan.plan, {
          replaceComponents: options.components && plan.plan.componentsComplete,
          applyCredits: options.credits,
          applyAbsenceLimit: options.limit,
          assessments: items.filter((item) => include(`item-${item.title}`)),
        });
      } else {
        await applyCalendar(schedule.semester, plan.plan, {
          applyDates: options.dates,
          periods: plan.plan.periods.filter((period, index) => include(`period-${index}`)),
        });
      }
      router.back();
    } catch (error) {
      Alert.alert('Could not save', (error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const switchColors = { true: colors.success };
  const rowSwitch = (key: string) => (
    <Switch value={include(key)} onValueChange={() => toggle(key)} trackColor={switchColors} />
  );
  const optionSwitch = (key: keyof typeof options) => (
    <Switch
      value={options[key]}
      onValueChange={(value) => setOptions((current) => ({ ...current, [key]: value }))}
      trackColor={switchColors}
    />
  );

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: copy.title,
          headerLeft: () => <HeaderButton title="Cancel" onPress={() => router.back()} />,
          headerRight:
            step === 'review' ? () => <HeaderButton title="Save" bold loading={saving} onPress={save} /> : undefined,
        }}
      />

      {step === 'pick' ? (
        <View style={styles.stack}>
          <Text color="secondaryLabel">{copy.help}</Text>
          <Button title="Take Photo" onPress={takePhoto} />
          <Button title="Choose Photo" variant="plain" onPress={choosePhoto} />
          <Button title="Choose PDF" variant="plain" onPress={choosePdf} />
        </View>
      ) : null}

      {step === 'reading' ? (
        <View style={styles.reading}>
          <ActivityIndicator size="large" color={colors.secondaryLabel} />
          <Text variant="headline">Reading your {copy.noun}…</Text>
          <Text variant="subheadline" color="secondaryLabel">
            This usually takes 10–30 seconds.
          </Text>
        </View>
      ) : null}

      {step === 'review' && plan?.notes ? (
        <ListSection header="Check this">
          <Text variant="subheadline" style={styles.note}>
            {plan.notes}
          </Text>
        </ListSection>
      ) : null}

      {step === 'review' && plan?.kind === 'schedule' ? (
        plan.plans.length === 0 ? (
          <Text color="secondaryLabel">No courses were found. Try a clearer photo.</Text>
        ) : (
          plan.plans.map((item, index) => (
            <ListSection
              key={index}
              header={item.existingCourseId ? 'Existing course — new class times' : 'New course'}
              footer={item.skipped > 0 ? `${item.skipped} class time(s) skipped: already added or unreadable.` : undefined}>
              <ListRow
                title={item.extracted.name}
                subtitle={[item.extracted.code, item.extracted.instructor].filter(Boolean).join(' · ') || undefined}
                accessory={rowSwitch(`course-${index}`)}
              />
              {item.sessions.map((session, sessionIndex) => (
                <ListRow
                  key={sessionIndex}
                  title={weekdayName(session.weekday)}
                  value={[`${formatTime(session.start_time)}–${formatTime(session.end_time)}`, session.room]
                    .filter(Boolean)
                    .join(' · ')}
                />
              ))}
            </ListSection>
          ))
        )
      ) : null}

      {step === 'review' && plan?.kind === 'syllabus' ? (
        <>
          <ListSection header="Course">
            {plan.plan.credits !== null ? (
              <ListRow title="Credits" value={formatScore(plan.plan.credits)} accessory={optionSwitch('credits')} />
            ) : null}
            {plan.plan.absenceLimit !== null ? (
              <ListRow title="Absence limit" value={String(plan.plan.absenceLimit)} accessory={optionSwitch('limit')} />
            ) : null}
          </ListSection>
          {plan.plan.components.length > 0 ? (
            <ListSection
              header="Grading"
              footer={
                plan.plan.componentsComplete
                  ? 'Turn on to replace this course’s grade parts. Scores already entered on items are kept.'
                  : 'These weights don’t add up to 100%, so your current grade parts are kept.'
              }>
              {plan.plan.componentsComplete ? (
                <ListRow title="Replace grade parts" accessory={optionSwitch('components')} />
              ) : null}
              {plan.plan.components.map((part, index) => (
                <ListRow key={index} title={part.name} value={`${formatScore(part.weight)}%`} />
              ))}
            </ListSection>
          ) : null}
          {course ? (
            <ListSection header="Exams and deadlines" footer="Items the course already has are left out.">
              {newAssessments(plan.plan.assessments, assessments.filter((a) => a.course_id === course.id)).map((item) => (
                <ListRow
                  key={item.title}
                  title={item.title}
                  subtitle={formatDue(item.due_at)}
                  accessory={rowSwitch(`item-${item.title}`)}
                />
              ))}
            </ListSection>
          ) : null}
        </>
      ) : null}

      {step === 'review' && plan?.kind === 'academic_calendar' ? (
        <>
          <ListSection
            header="Semester"
            footer={schedule.semester ? `Updates ${schedule.semester.name}.` : 'Creates your semester with these dates.'}>
            <ListRow title="Starts" value={plan.plan.start ? formatDate(plan.plan.start) : 'Not found'} />
            <ListRow title="Ends" value={plan.plan.end ? formatDate(plan.plan.end) : 'Not found'} />
            {schedule.semester && (plan.plan.start || plan.plan.end) ? (
              <ListRow title="Use these dates" accessory={optionSwitch('dates')} />
            ) : null}
          </ListSection>
          <ListSection
            header="Holidays, breaks and exam weeks"
            footer={plan.plan.skipped > 0 ? `${plan.plan.skipped} skipped: already added or unreadable.` : undefined}>
            {plan.plan.periods.map((period, index) => (
              <ListRow
                key={index}
                title={period.name}
                subtitle={`${formatDate(period.start_date)}${
                  period.end_date !== period.start_date ? ` – ${formatDate(period.end_date)}` : ''
                }`}
                accessory={rowSwitch(`period-${index}`)}
              />
            ))}
          </ListSection>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: spacing.md,
  },
  reading: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxl * 2,
  },
  note: {
    padding: spacing.lg,
  },
});
