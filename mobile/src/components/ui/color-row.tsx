import { Pressable, StyleSheet, View } from 'react-native';

import { COURSE_COLORS, spacing, useColors } from '@/theme';

type ColorRowProps = {
  value: string | null;
  onChange: (color: string) => void;
};

export function ColorRow({ value, onChange }: ColorRowProps) {
  const colors = useColors();

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Course color" style={styles.row}>
      {COURSE_COLORS.map((color) => {
        const selected = color.hex === value;
        return (
          <Pressable
            key={color.hex}
            accessibilityRole="radio"
            accessibilityLabel={color.name}
            accessibilityState={{ selected }}
            hitSlop={4}
            onPress={() => onChange(color.hex)}
            style={[styles.ring, { borderColor: selected ? colors.label : 'transparent' }]}>
            <View style={[styles.swatch, { backgroundColor: color.hex }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.md,
    padding: spacing.lg,
  },
  ring: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
});
