import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { radius, spacing, useColors } from '@/theme';

import { Text } from './text';

type DateTimeRowProps = {
  title: string;
  value: Date;
  mode: 'date' | 'time';
  onChange: (value: Date) => void;
  minimumDate?: Date;
};

function format(value: Date, mode: 'date' | 'time') {
  return mode === 'date'
    ? value.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : value.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

// List row with a native picker: iOS shows its compact inline pill, Android opens the system dialog.
export function DateTimeRow({ title, value, mode, onChange, minimumDate }: DateTimeRowProps) {
  const colors = useColors();

  return (
    <View style={styles.row}>
      <Text>{title}</Text>
      {Platform.OS === 'ios' ? (
        <DateTimePicker
          value={value}
          mode={mode}
          display="compact"
          locale="en_GB"
          minuteInterval={mode === 'time' ? 5 : undefined}
          minimumDate={minimumDate}
          accentColor={colors.tint}
          onChange={(_event, next) => next && onChange(next)}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${title}: ${format(value, mode)}`}
          onPress={() =>
            DateTimePickerAndroid.open({
              value,
              mode,
              is24Hour: true,
              minimumDate,
              onChange: (event, next) => event.type === 'set' && next && onChange(next),
            })
          }
          style={[styles.pill, { backgroundColor: colors.fill }]}>
          <Text>{format(value, mode)}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  pill: {
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
});
