import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { ChatMessage } from '@/components/chat-message';
import { EmptyState } from '@/components/ui/empty-state';
import { HeaderButton } from '@/components/ui/header-button';
import { Text } from '@/components/ui/text';
import { useActions, useMessages, useSendMessage } from '@/lib/chat';
import { radius, spacing, typography, useColors } from '@/theme';

const SUGGESTIONS = [
  "What's on my schedule tomorrow?",
  'How many absences do I have left?',
  'What do I need on my finals?',
  'Explain the main topics from my latest slides',
];

type Row = { id: string; role: 'user' | 'assistant'; content: string; citations: unknown; pending?: boolean };

export default function AssistantScreen() {
  const params = useLocalSearchParams<{ conversation?: string }>();
  const colors = useColors();
  const headerHeight = useHeaderHeight();
  const [conversationId, setConversationId] = useState<string | null>(params.conversation ?? null);
  const [draft, setDraft] = useState('');
  const [outgoing, setOutgoing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Opening a chat from history passes its id as a route param; switch to it when that param changes.
  const [routeConversation, setRouteConversation] = useState(params.conversation);
  if (params.conversation !== routeConversation) {
    setRouteConversation(params.conversation);
    if (params.conversation) setConversationId(params.conversation);
  }

  const { data: messages = [] } = useMessages(conversationId);
  const { data: actions = [] } = useActions(conversationId);
  const send = useSendMessage();

  const rows: Row[] = [
    ...messages.map((message) => ({ ...message, citations: message.citations as unknown })),
    ...(outgoing ? [{ id: 'outgoing', role: 'user' as const, content: outgoing, citations: [], pending: true }] : []),
  ];

  function submit(text: string) {
    const message = text.trim();
    if (!message || send.isPending) return;
    setDraft('');
    setError(null);
    setOutgoing(message);
    send.mutate(
      { message, conversationId },
      {
        onSuccess: (result) => setConversationId(result.conversation_id),
        onError: (failure) => {
          setError(failure.message);
          setDraft(message);
        },
        onSettled: () => setOutgoing(null),
      },
    );
  }

  function newChat() {
    setConversationId(null);
    setError(null);
    router.setParams({ conversation: undefined });
  }

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={headerHeight}>
      <Stack.Screen
        options={{
          headerLargeTitleEnabled: false,
          headerLeft: () => <HeaderButton title="Chats" onPress={() => router.push('/ai/history')} />,
          headerRight: () => <HeaderButton title="New" bold onPress={newChat} disabled={!conversationId} />,
        }}
      />

      {rows.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState
            symbol={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }}
            title="Ask UniPilot"
            message="It knows your schedule, attendance, grades and deadlines, and can search your course files."
          />
          <View style={styles.suggestions}>
            {SUGGESTIONS.map((suggestion) => (
              <Pressable
                key={suggestion}
                accessibilityRole="button"
                onPress={() => submit(suggestion)}
                style={({ pressed }) => [styles.suggestion, { backgroundColor: colors.surface }, pressed && styles.pressed]}>
                <Text variant="subheadline">{suggestion}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : (
        <FlatList
          // Inverted so the newest message sits at the bottom and new ones appear without manual scrolling.
          inverted
          data={[...rows].reverse()}
          keyExtractor={(row) => row.id}
          contentContainerStyle={styles.messages}
          keyboardDismissMode="interactive"
          ListHeaderComponent={
            send.isPending ? (
              <View style={styles.thinking}>
                <ActivityIndicator color={colors.secondaryLabel} />
                <Text variant="subheadline" color="secondaryLabel">
                  Thinking…
                </Text>
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <ChatMessage
              message={{ role: item.role, content: item.content, citations: (item.citations ?? []) as never }}
              actions={item.role === 'assistant' ? actions.filter((action) => action.message_id === item.id) : []}
            />
          )}
        />
      )}

      {error ? (
        <Text variant="footnote" color="destructive" style={styles.error}>
          {error}
        </Text>
      ) : null}

      <View style={[styles.inputBar, { borderTopColor: colors.separator, backgroundColor: colors.background }]}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Message UniPilot"
          placeholderTextColor={colors.tertiaryLabel}
          selectionColor={colors.tint}
          multiline
          accessibilityLabel="Message"
          style={[typography.body, styles.input, { backgroundColor: colors.surface, color: colors.label }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          disabled={!draft.trim() || send.isPending}
          onPress={() => submit(draft)}
          style={({ pressed }) => [
            styles.send,
            { backgroundColor: colors.tint },
            (!draft.trim() || send.isPending || pressed) && styles.pressed,
          ]}>
          <SymbolView
            name={{ ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' }}
            size={18}
            weight="bold"
            tintColor={colors.onTint}
          />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  suggestions: {
    gap: spacing.sm,
  },
  suggestion: {
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  messages: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  thinking: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  error: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xs,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    borderRadius: radius.xl + 4,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm + 1,
    paddingBottom: spacing.sm + 1,
  },
  send: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.4,
  },
});
