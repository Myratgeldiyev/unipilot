import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { typography, useColors, type Colors, type TypographyVariant } from '@/theme';

export type TextProps = RNTextProps & {
  variant?: TypographyVariant;
  color?: keyof Colors;
};

export function Text({ variant = 'body', color = 'label', style, ...rest }: TextProps) {
  const colors = useColors();
  return <RNText style={[typography[variant], { color: colors[color] }, style]} {...rest} />;
}
