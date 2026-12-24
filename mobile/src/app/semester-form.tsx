import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { DateTimeRow } from '@/components/ui/date-time-row';
import { HeaderButton } from '@/components/ui/header-button';
import { ListInputRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { useActiveSemester, useSaveSemester } from '@/lib/data';
import { addDays, parseISODate, toISODate } from '@/lib/schedule';

function suggestedName(today: Date) {
  // Spring semesters start in Jan–Jun, fall semesters in Jul–Dec.
  return `${today.getMonth() < 6 ? 'Spring' : 'Fall'} ${today.getFullYear()}`;
}

export default function SemesterFormScreen() {
  const { data: existing } = useActiveSemester();
  const save = useSaveSemester();
  const today = new Date();

  const [name, setName] = useState(existing?.name ?? suggestedName(today));
  const [start, setStart] = useState(existing ? parseISODate(existing.start_date) : today);
  const [end, setEnd] = useState(existing ? parseISODate(existing.end_date) : addDays(today, 7 * 15));

  const valid = name.trim().length > 0 && toISODate(end) >= toISODate(start);

  function handleSave() {
    save.mutate(
      { id: existing?.id, name: name.trim(), start_date: toISODate(start), end_date: toISODate(end) },
      {
        onSuccess: () => router.back(),
        onError: (error) => Alert.alert('Could not save semester', error.message),
      },
    );
  }

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: existing ? 'Edit Semester' : 'New Semester',
          headerLeft: () => <HeaderButton title="Cancel" onPress={() => router.back()} />,
          headerRight: () => (
            <HeaderButton title="Save" bold disabled={!valid} loading={save.isPending} onPress={handleSave} />
          ),
        }}
      />
      <ListSection>
        <ListInputRow title="Name" value={name} onChangeText={setName} placeholder="Spring 2027" />
      </ListSection>
      <ListSection
        header="Dates"
        footer="Classes repeat every week between these dates. Holidays come from your academic calendar later.">
        <DateTimeRow title="Starts" mode="date" value={start} onChange={setStart} />
        <DateTimeRow title="Ends" mode="date" value={end} onChange={setEnd} minimumDate={start} />
      </ListSection>
    </Screen>
  );
}
