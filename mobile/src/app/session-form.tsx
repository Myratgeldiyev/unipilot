import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { DateTimeRow } from '@/components/ui/date-time-row';
import { HeaderButton } from '@/components/ui/header-button';
import { ListInputRow, ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useDeleteSession, useSaveSession, useSessions } from '@/lib/data';
import { minutesToTime, timeToMinutes, WEEKDAYS } from '@/lib/schedule';
import { spacing } from '@/theme';

const WEEKDAY_OPTIONS = WEEKDAYS.map((day) => ({ value: String(day.value), label: day.short }));

function timeToDate(time: string): Date {
  const date = new Date();
  const minutes = timeToMinutes(time);
  date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return date;
}

function dateToTime(date: Date): string {
  return minutesToTime(date.getHours() * 60 + date.getMinutes());
}

export default function SessionFormScreen() {
  const { courseId, id } = useLocalSearchParams<{ courseId: string; id?: string }>();
  const { data: sessions } = useSessions();
  const existing = sessions?.find((session) => session.id === id);
  const save = useSaveSession();
  const remove = useDeleteSession();

  const [weekday, setWeekday] = useState(String(existing?.weekday ?? 1));
  const [start, setStart] = useState(timeToDate(existing?.start_time ?? '09:00:00'));
  const [end, setEnd] = useState(timeToDate(existing?.end_time ?? '10:50:00'));
  const [room, setRoom] = useState(existing?.room ?? '');
  const [label, setLabel] = useState(existing?.label ?? '');

  const valid = dateToTime(end) > dateToTime(start);

  function handleSave() {
    save.mutate(
      {
        id: existing?.id,
        course_id: existing?.course_id ?? courseId,
        weekday: Number(weekday),
        start_time: dateToTime(start),
        end_time: dateToTime(end),
        room: room.trim() || null,
        label: label.trim() || null,
      },
      {
        onSuccess: () => router.back(),
        onError: (error) => Alert.alert('Could not save class time', error.message),
      },
    );
  }

  function confirmDelete() {
    if (!existing) return;
    Alert.alert('Delete this class time?', 'Attendance recorded for it is deleted too.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          remove.mutate(existing.id, {
            onSuccess: () => router.back(),
            onError: (error) => Alert.alert('Could not delete class time', error.message),
          }),
      },
    ]);
  }

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: existing ? 'Edit Class Time' : 'New Class Time',
          headerLeft: () => <HeaderButton title="Cancel" onPress={() => router.back()} />,
          headerRight: () => (
            <HeaderButton title="Save" bold disabled={!valid} loading={save.isPending} onPress={handleSave} />
          ),
        }}
      />
      <ListSection header="Day">
        <View style={styles.segment}>
          <SegmentedControl accessibilityLabel="Weekday" options={WEEKDAY_OPTIONS} value={weekday} onChange={setWeekday} />
        </View>
      </ListSection>
      <ListSection header="Time" footer={valid ? undefined : 'The class must end after it starts.'}>
        <DateTimeRow title="Starts" mode="time" value={start} onChange={setStart} />
        <DateTimeRow title="Ends" mode="time" value={end} onChange={setEnd} />
      </ListSection>
      <ListSection footer="Use a label to tell apart a course's lecture, lab or recitation.">
        <ListInputRow title="Room" value={room} onChangeText={setRoom} placeholder="B204" />
        <ListInputRow title="Label" value={label} onChangeText={setLabel} placeholder="Lecture, Lab…" />
      </ListSection>
      {existing ? (
        <ListSection>
          <ListRow title="Delete Class Time" destructive onPress={confirmDelete} />
        </ListSection>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  segment: {
    padding: spacing.md,
  },
});
