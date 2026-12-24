import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Switch, View } from 'react-native';

import { DateTimeRow } from '@/components/ui/date-time-row';
import { ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { displayNameOf, signOut, useSession } from '@/lib/auth';
import { useMemories, useMonthlySpend } from '@/lib/chat';
import { formatCost } from '@/lib/chat-format';
import { useActiveSemester, useArchiveSemester, useProfile, useUpdateProfile } from '@/lib/data';
import {
  checkInNotificationsEnabled,
  coachNotificationsEnabled,
  setCheckInNotificationsEnabled,
  setCoachNotificationsEnabled,
} from '@/lib/notifications';
import { minutesToTime, parseISODate, timeToMinutes } from '@/lib/schedule';
import { radius, spacing, useColors } from '@/theme';
import { useThemePreference, type ThemePreference } from '@/theme/appearance';

const THEME_OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const satisfies readonly { value: ThemePreference; label: string }[];

const LEAD_OPTIONS = [
  { value: '30', label: '30 min before' },
  { value: '60', label: '1 h before' },
  { value: '90', label: '1.5 h before' },
] as const;

function timeAsDate(time: string) {
  const minutes = timeToMinutes(time);
  const date = new Date();
  date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return date;
}

function dateAsTime(date: Date) {
  return minutesToTime(date.getHours() * 60 + date.getMinutes());
}

function formatDate(iso: string) {
  return parseISODate(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function ProfileScreen() {
  const { session } = useSession();
  const { preference, setPreference } = useThemePreference();
  const { data: semester } = useActiveSemester();
  const archiveSemester = useArchiveSemester();

  function confirmNewSemester() {
    if (!semester) return;
    Alert.alert(
      `Start a new semester?`,
      `${semester.name} is archived with its courses, attendance and grades. You then set up the new semester.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive & Start New',
          style: 'destructive',
          onPress: () =>
            archiveSemester.mutate(semester.id, {
              onSuccess: () => router.push('/semester-form'),
              onError: (error) => Alert.alert('Could not archive', error.message),
            }),
        },
      ],
    );
  }
  const [checkIns, setCheckIns] = useState(checkInNotificationsEnabled);
  const [coach, setCoach] = useState(coachNotificationsEnabled);
  const { data: profile } = useProfile();
  const updateProfile = useUpdateProfile();
  const { data: memories = [] } = useMemories();
  const { data: spend } = useMonthlySpend();

  async function toggleCheckIns(next: boolean) {
    const enabled = await setCheckInNotificationsEnabled(next);
    setCheckIns(enabled);
    if (next && !enabled) {
      Alert.alert('Notifications are off', 'Allow notifications for UniPilot in the Settings app to get class check-ins.');
    }
  }
  const colors = useColors();

  async function toggleCoach(next: boolean) {
    const enabled = await setCoachNotificationsEnabled(next);
    setCoach(enabled);
    if (next && !enabled) {
      Alert.alert('Notifications are off', 'Allow notifications for UniPilot in the Settings app to get reminders.');
    }
  }

  const saveProfile = (values: Parameters<typeof updateProfile.mutate>[0]) =>
    updateProfile.mutate(values, { onError: (error) => Alert.alert('Could not save', error.message) });

  const quietOn = !!profile?.quiet_hours_start && !!profile?.quiet_hours_end;

  function confirmSignOut() {
    Alert.alert('Sign out?', 'You can sign back in at any time.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: signOut },
    ]);
  }

  return (
    <Screen refreshable>
      <ListSection header="Account">
        <ListRow title="Name" value={displayNameOf(session) ?? '—'} />
        <ListRow title="Email" value={session?.user.email ?? '—'} />
      </ListSection>

      <ListSection header="Semester">
        {semester ? (
          <ListRow
            title={semester.name}
            subtitle={`${formatDate(semester.start_date)} – ${formatDate(semester.end_date)}`}
            chevron
            onPress={() => router.push('/semester-form')}
          />
        ) : (
          <ListRow title="Set Up Semester" chevron onPress={() => router.push('/semester-form')} />
        )}
        <ListRow
          title="Import Academic Calendar"
          chevron
          onPress={() => router.push({ pathname: '/import-document', params: { kind: 'academic_calendar' } })}
        />
        {semester ? <ListRow title="Start New Semester" onPress={confirmNewSemester} /> : null}
      </ListSection>

      <ListSection header="Grades" footer="Defaults for new courses. Each course can change its own parts and scale.">
        <ListRow
          title="Grade Template"
          value={profile ? `${(Array.isArray(profile.grade_template) ? profile.grade_template.length : 0)} parts` : undefined}
          chevron
          onPress={() => router.push('/grade-template')}
        />
        <ListRow title="Letter Scale" chevron onPress={() => router.push('/letter-scale')} />
      </ListSection>

      <ListSection header="Assistant" footer="AI cost is tracked per call. The plan is about $5–15 a month.">
        <ListRow
          title="Assistant Memory"
          value={memories.length ? String(memories.length) : undefined}
          chevron
          onPress={() => router.push('/profile/memory')}
        />
        <ListRow
          title="AI cost this month"
          value={spend ? `${formatCost(spend.usd)} · ${spend.calls} call${spend.calls === 1 ? '' : 's'}` : '—'}
        />
      </ListSection>

      <ListSection
        header="Notifications"
        footer="When a class ends, UniPilot asks whether you attended. Answer right from the notification.">
        <ListRow
          title="Class check-ins"
          accessory={<Switch value={checkIns} onValueChange={toggleCheckIns} trackColor={{ true: colors.success }} />}
        />
      </ListSection>

      <ListSection
        header="Coach"
        footer="A morning summary before your first class (09:00 on days without classes), plus reminders for exams in 3 days and tomorrow and for deadlines. During quiet hours reminders wait until they end.">
        <ListRow
          title="Morning summary & reminders"
          accessory={<Switch value={coach} onValueChange={toggleCoach} trackColor={{ true: colors.success }} />}
        />
        {profile ? (
          <View style={styles.segmentRow}>
            <SegmentedControl
              accessibilityLabel="Summary before first class"
              options={LEAD_OPTIONS}
              value={String(profile.morning_summary_lead_minutes)}
              onChange={(value) => saveProfile({ morning_summary_lead_minutes: Number(value) })}
            />
          </View>
        ) : null}
        <ListRow
          title="Quiet hours"
          accessory={
            <Switch
              value={quietOn}
              trackColor={{ true: colors.success }}
              onValueChange={(on) =>
                saveProfile(on ? { quiet_hours_start: '23:00:00', quiet_hours_end: '07:00:00' } : { quiet_hours_start: null, quiet_hours_end: null })
              }
            />
          }
        />
        {quietOn && profile ? (
          <DateTimeRow
            title="From"
            mode="time"
            value={timeAsDate(profile.quiet_hours_start!)}
            onChange={(date) => saveProfile({ quiet_hours_start: dateAsTime(date) })}
          />
        ) : null}
        {quietOn && profile ? (
          <DateTimeRow
            title="Until"
            mode="time"
            value={timeAsDate(profile.quiet_hours_end!)}
            onChange={(date) => saveProfile({ quiet_hours_end: dateAsTime(date) })}
          />
        ) : null}
      </ListSection>

      <ListSection header="Appearance" footer="System follows your iPhone's light or dark setting.">
        <View style={[styles.segmentRow, { backgroundColor: colors.surface }]}>
          <SegmentedControl
            accessibilityLabel="Theme"
            options={THEME_OPTIONS}
            value={preference}
            onChange={setPreference}
          />
        </View>
      </ListSection>

      <ListSection>
        <ListRow title="Sign Out" destructive onPress={confirmSignOut} />
      </ListSection>
    </Screen>
  );
}

const styles = StyleSheet.create({
  segmentRow: {
    padding: spacing.md,
    borderRadius: radius.lg,
  },
});
