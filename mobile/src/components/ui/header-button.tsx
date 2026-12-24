import { ActivityIndicator, Pressable } from 'react-native';

import { useColors } from '@/theme';

import { Text } from './text';

type HeaderButtonProps = {
  title: string;
  onPress: () => void;
  bold?: boolean;
  disabled?: boolean;
  loading?: boolean;
};

export function HeaderButton({ title, onPress, bold, disabled, loading }: HeaderButtonProps) {
  const colors = useColors();
  if (loading) return <ActivityIndicator color={colors.tint} />;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: disabled ? 0.35 : pressed ? 0.6 : 1 })}>
      <Text color="tint" style={bold ? { fontWeight: '600' } : undefined}>
        {title}
      </Text>
    </Pressable>
  );
}
