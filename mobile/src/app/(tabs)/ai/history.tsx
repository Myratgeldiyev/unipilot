import { router, Stack } from 'expo-router';
import { Alert } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { ListRow, ListSection } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { useConversations, useDeleteConversation } from '@/lib/chat';

function formatUpdated(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function ChatHistoryScreen() {
  const { data: conversations = [], isLoading } = useConversations();
  const remove = useDeleteConversation();

  function showActions(id: string, title: string) {
    Alert.alert(title, undefined, [
      { text: 'Open', onPress: () => router.dismissTo({ pathname: '/ai', params: { conversation: id } }) },
      {
        text: 'Delete Chat',
        style: 'destructive',
        onPress: () => remove.mutate(id, { onError: (error) => Alert.alert('Could not delete', error.message) }),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Chats' }} />
      {isLoading ? null : conversations.length === 0 ? (
        <EmptyState
          symbol={{ ios: 'bubble.left.and.bubble.right', android: 'forum', web: 'forum' }}
          title="No chats yet"
          message="Your conversations with UniPilot are kept here."
        />
      ) : (
        <ListSection>
          {conversations.map((conversation) => (
            <ListRow
              key={conversation.id}
              title={conversation.title}
              value={formatUpdated(conversation.updated_at)}
              chevron
              onPress={() => showActions(conversation.id, conversation.title)}
            />
          ))}
        </ListSection>
      )}
    </Screen>
  );
}
