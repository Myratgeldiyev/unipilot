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
        message="Add your semester dates first. Then add your courses and their weekly class times."
      />
      <Button title="Set Up Semester" onPress={() => router.push('/semester-form')} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
});
