import { ActivityIndicator, Pressable, StyleSheet, type PressableProps } from 'react-native';

import { radius, spacing, typography, useColors } from '@/theme';

import { Text } from './text';

type ButtonProps = Omit<PressableProps, 'children'> & {
  title: string;
  variant?: 'filled' | 'plain';
  destructive?: boolean;
  loading?: boolean;
};

export function Button({
  title,
  variant = 'filled',
  destructive = false,
  loading = false,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const colors = useColors();
  const isDisabled = disabled || loading;
  const accent = destructive ? colors.destructive : colors.tint;
  const filled = variant === 'filled';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={(state) => [
        styles.base,
        filled && { backgroundColor: accent },
        (state.pressed || isDisabled) && { opacity: state.pressed ? 0.7 : 0.4 },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      {loading ? (
        <ActivityIndicator color={filled ? colors.onTint : accent} />
      ) : (
        <Text style={[typography.headline, { color: filled ? colors.onTint : accent }]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
