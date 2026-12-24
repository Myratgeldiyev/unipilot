import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { radius, spacing, typography, useColors } from '@/theme';

import { Text } from './text';

type TextFieldProps = TextInputProps & {
  label: string;
  error?: string | null;
};

export function TextField({ label, error, style, ...rest }: TextFieldProps) {
  const colors = useColors();

  return (
    <View style={styles.container}>
      <Text variant="footnote" color="secondaryLabel" style={styles.label}>
        {label.toUpperCase()}
      </Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.tertiaryLabel}
        selectionColor={colors.tint}
        style={[
          typography.body,
          styles.input,
          { backgroundColor: colors.surface, color: colors.label },
          error ? { borderColor: colors.destructive, borderWidth: 1 } : null,
          style,
        ]}
        {...rest}
      />
      {error ? (
        <Text variant="footnote" color="destructive" style={styles.label}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs + 2,
  },
  label: {
    paddingHorizontal: spacing.lg,
  },
  input: {
    minHeight: 48,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
  },
});
