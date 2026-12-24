import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { radius, spacing, useColors } from '@/theme';

type AuthFormProps = PropsWithChildren<{
  title: string;
  subtitle: string;
  error?: string | null;
}>;

// Shared frame for the sign-in and sign-up screens.
export function AuthForm({ title, subtitle, error, children }: AuthFormProps) {
  const colors = useColors();

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text variant="largeTitle">{title}</Text>
            <Text variant="body" color="secondaryLabel">
              {subtitle}
            </Text>
          </View>
          {error ? (
            <View accessibilityRole="alert" style={[styles.error, { backgroundColor: colors.fill }]}>
              <Text variant="subheadline" color="destructive">
                {error}
              </Text>
            </View>
          ) : null}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.xl,
  },
  header: {
    gap: spacing.sm,
  },
  error: {
    borderRadius: radius.md,
    padding: spacing.md,
  },
});
