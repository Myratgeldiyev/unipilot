import { Children, Fragment, type PropsWithChildren, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { radius, spacing, useColors } from '@/theme';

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
  value?: string;
  accessory?: ReactNode;
  destructive?: boolean;
  onPress?: () => void;
};

export function ListRow({ title, value, accessory, destructive, onPress }: ListRowProps) {
  const content = (
    <View style={styles.row}>
      <Text color={destructive ? 'destructive' : 'label'} style={styles.title}>
        {title}
      </Text>
      {value ? (
        <Text color="secondaryLabel" numberOfLines={1} style={styles.value}>
          {value}
        </Text>
      ) : null}
      {accessory}
    </View>
  );

  if (!onPress) return content;

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.6 }}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
  value: {
    flex: 1,
    textAlign: 'right',
  },
});
