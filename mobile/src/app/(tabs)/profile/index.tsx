import { Alert, StyleSheet, View } from 'react-native';

import { ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { displayNameOf, signOut, useSession } from '@/lib/auth';
import { radius, spacing, useColors } from '@/theme';
import { useThemePreference, type ThemePreference } from '@/theme/appearance';

const THEME_OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const satisfies readonly { value: ThemePreference; label: string }[];

export default function ProfileScreen() {
  const { session } = useSession();
  const { preference, setPreference } = useThemePreference();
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
