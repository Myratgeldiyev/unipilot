import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { radius, spacing, useColors } from '@/theme';

/** Shown when the latest refresh failed; the screen keeps showing saved data. */
export function OfflineNotice({ error }: { error: unknown }) {
  const colors = useColors();
  if (!error) return null;
  return (
    <View accessibilityRole="alert" style={[styles.notice, { backgroundColor: colors.fill }]}>
      <Text variant="footnote" color="secondaryLabel">
        Can&apos;t reach UniPilot right now — showing what was saved on this phone. Pull down to try again.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    borderRadius: radius.md,
    padding: spacing.md,
  },
});
