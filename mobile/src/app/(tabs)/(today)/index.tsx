import { StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { displayNameOf, useSession } from '@/lib/auth';
import { greetingFor } from '@/lib/greeting';
import { spacing } from '@/theme';

export default function TodayScreen() {
  const { session } = useSession();
  const now = new Date();
  const name = displayNameOf(session);
  const dateLabel = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <Screen>
      <View style={styles.header}>
        <Text variant="title2">
          {greetingFor(now)}
          {name ? `, ${name}` : ''}
        </Text>
        <Text variant="subheadline" color="secondaryLabel">
          {dateLabel}
        </Text>
      </View>
      <EmptyState
        symbol={{ ios: 'calendar.badge.plus', android: 'event', web: 'event' }}
        title="No classes yet"
        message="Add your schedule to see today's classes, deadlines and exams here."
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
});
