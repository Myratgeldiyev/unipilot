import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { spacing } from '@/theme';

// Shown wherever a screen needs a semester and none exists yet.
export function SemesterPrompt() {
  return (
    <View style={styles.container}>
      <EmptyState
        symbol={{ ios: 'graduationcap', android: 'school', web: 'school' }}
        title="Set up your semester"
        message="Import your university's academic calendar, or enter the semester dates yourself."
      />
      <Button
        title="Import Academic Calendar"
        onPress={() => router.push({ pathname: '/import-document', params: { kind: 'academic_calendar' } })}
      />
      <Button title="Enter Dates Manually" variant="plain" onPress={() => router.push('/semester-form')} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
});
