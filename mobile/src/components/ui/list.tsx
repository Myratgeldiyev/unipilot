import { SymbolView } from 'expo-symbols';
import { Children, Fragment, type PropsWithChildren, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { radius, spacing, typography, useColors } from '@/theme';

import { Text } from './text';

type ListSectionProps = PropsWithChildren<{
  header?: string;
  footer?: string;
}>;

// iOS "inset grouped" list section: rounded card with hairline separators between rows.
export function ListSection({ header, footer, children }: ListSectionProps) {
  const colors = useColors();
  const rows = Children.toArray(children);

  return (
    <View style={styles.section}>
      {header ? (
        <Text variant="footnote" color="secondaryLabel" style={styles.caption}>
          {header.toUpperCase()}
        </Text>
      ) : null}
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        {rows.map((row, index) => (
          <Fragment key={index}>
            {index > 0 ? (
              <View style={[styles.separator, { backgroundColor: colors.separator }]} />
            ) : null}
            {row}
          </Fragment>
        ))}
      </View>
      {footer ? (
        <Text variant="footnote" color="secondaryLabel" style={styles.caption}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

type ListRowProps = {
  title: string;
  subtitle?: string;
  value?: string;
  leading?: ReactNode;
  accessory?: ReactNode;
  chevron?: boolean;
  destructive?: boolean;
  onPress?: () => void;
};

export function ListRow({
  title,
  subtitle,
  value,
  leading,
  accessory,
  chevron,
  destructive,
  onPress,
}: ListRowProps) {
  const colors = useColors();
  const content = (
    <View style={styles.row}>
      {leading}
      <View style={subtitle || !value ? styles.stacked : styles.title}>
        <Text color={destructive ? 'destructive' : 'label'} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="subheadline" color="secondaryLabel" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text color="secondaryLabel" numberOfLines={1} style={styles.value}>
          {value}
        </Text>
      ) : null}
      {accessory}
      {chevron ? (
        <SymbolView
          name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
          size={14}
          weight="semibold"
          tintColor={colors.tertiaryLabel}
        />
      ) : null}
    </View>
  );

  if (!onPress) return content;

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.6 }}>
      {content}
    </Pressable>
  );
}

type ListInputRowProps = TextInputProps & { title: string };

// Settings-style row: label on the left, editable value on the right.
export function ListInputRow({ title, style, ...rest }: ListInputRowProps) {
  const colors = useColors();
  return (
    <View style={styles.row}>
      <Text style={styles.title}>{title}</Text>
      <TextInput
        accessibilityLabel={title}
        placeholderTextColor={colors.tertiaryLabel}
        selectionColor={colors.tint}
        style={[typography.body, styles.input, { color: colors.label }, style]}
        {...rest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    flex: 1,
    textAlign: 'right',
    paddingVertical: 0,
  },
  section: {
    gap: spacing.sm,
  },
  caption: {
    paddingHorizontal: spacing.lg,
  },
  card: {
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: spacing.lg,
  },
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  title: {
    flexShrink: 0,
  },
  stacked: {
    flex: 1,
    gap: 2,
  },
  value: {
    flex: 1,
    textAlign: 'right',
  },
});
