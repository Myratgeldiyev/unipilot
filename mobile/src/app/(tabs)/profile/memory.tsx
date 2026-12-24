import { Stack } from 'expo-router';
import { Alert } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { useDeleteMemory, useMemories } from '@/lib/chat';

export default function MemoryScreen() {
  const { data: memories = [], isLoading } = useMemories();
  const remove = useDeleteMemory();

  function confirmDelete(id: string, content: string) {
    Alert.alert('Forget this?', content, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Forget',
        style: 'destructive',
        onPress: () => remove.mutate(id, { onError: (error) => Alert.alert('Could not delete', error.message) }),
      },
    ]);
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Assistant Memory' }} />
      {isLoading ? null : memories.length === 0 ? (
        <EmptyState
          symbol={{ ios: 'brain', android: 'psychology', web: 'psychology' }}
          title="Nothing remembered yet"
          message="As you chat, UniPilot saves lasting facts about you — like when you prefer to study. They show up here."
        />
      ) : (
        <ListSection footer="Tap a memory to make UniPilot forget it.">
          {memories.map((memory) => (
            <ListRow key={memory.id} title={memory.content} onPress={() => confirmDelete(memory.id, memory.content)} />
          ))}
        </ListSection>
      )}
    </Screen>
  );
}
