import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Switch, View } from 'react-native';

import { ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { displayNameOf, signOut, useSession } from '@/lib/auth';
import { useActiveSemester } from '@/lib/data';
import { checkInNotificationsEnabled, setCheckInNotificationsEnabled } from '@/lib/notifications';
import { parseISODate } from '@/lib/schedule';
import { radius, spacing, useColors } from '@/theme';
import { useThemePreference, type ThemePreference } from '@/theme/appearance';

const THEME_OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const satisfies readonly { value: ThemePreference; label: string }[];

function formatDate(iso: string) {
  return parseISODate(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function ProfileScreen() {
  const { session } = useSession();
  const { preference, setPreference } = useThemePreference();
  const { data: semester } = useActiveSemester();
  const [checkIns, setCheckIns] = useState(checkInNotificationsEnabled);

  async function toggleCheckIns(next: boolean) {
    const enabled = await setCheckInNotificationsEnabled(next);
    setCheckIns(enabled);
    if (next && !enabled) {
      Alert.alert('Notifications are off', 'Allow notifications for UniPilot in the Settings app to get class check-ins.');
    }
  }
  const colors = useColors();

  function confirmSignOut() {
    Alert.alert('Sign out?', 'You can sign back in at any time.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: signOut },
    ]);
  }

  return (
    <Screen>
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
      </ListSection>

      <ListSection
        header="Notifications"
        footer="When a class ends, UniPilot asks whether you attended. Answer right from the notification.">
        <ListRow
          title="Class check-ins"
          accessory={<Switch value={checkIns} onValueChange={toggleCheckIns} trackColor={{ true: colors.success }} />}
        />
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
