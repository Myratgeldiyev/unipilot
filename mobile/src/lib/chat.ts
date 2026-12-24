import { useMutation, useQuery } from '@tanstack/react-query';

import { resolveAction, sendChat } from './api';
import type { AiAction, ChatMessage } from './chat-format';
import { unwrap, unwrapMaybe } from './data';
import type { Tables } from './database.types';
import { queryClient } from './query-client';
import { supabase } from './supabase';

export type Conversation = Tables<'conversations'>;
export type Memory = Tables<'ai_memories'>;

export const chatKeys = {
  conversations: ['conversations'] as const,
  messages: (conversationId: string) => ['chat_messages', conversationId] as const,
  actions: (conversationId: string) => ['ai_actions', conversationId] as const,
  memories: ['ai_memories'] as const,
  spend: ['ai_usage', 'month'] as const,
};

export function useConversations() {
  return useQuery({
    queryKey: chatKeys.conversations,
    queryFn: async (): Promise<Conversation[]> =>
      unwrap(await supabase.from('conversations').select('*').order('updated_at', { ascending: false }).limit(50)),
  });
}

export function useMessages(conversationId: string | null) {
  return useQuery({
    queryKey: chatKeys.messages(conversationId ?? ''),
    enabled: !!conversationId,
    queryFn: async (): Promise<ChatMessage[]> =>
      unwrap(
        await supabase.from('chat_messages').select('*').eq('conversation_id', conversationId!).order('created_at'),
      ),
  });
}

export function useActions(conversationId: string | null) {
  return useQuery({
    queryKey: chatKeys.actions(conversationId ?? ''),
    enabled: !!conversationId,
    queryFn: async (): Promise<AiAction[]> =>
      unwrap(await supabase.from('ai_actions').select('*').eq('conversation_id', conversationId!).order('created_at')),
  });
}

/** The assistant may have changed courses, grades or attendance: refresh everything. */
function refreshAllData() {
  return queryClient.invalidateQueries();
}

export function useSendMessage() {
  return useMutation({
    mutationFn: ({ message, conversationId }: { message: string; conversationId: string | null }) =>
      sendChat(message, conversationId),
    onSuccess: refreshAllData,
  });
}

export function useResolveAction() {
  return useMutation({
    mutationFn: ({ actionId, verb }: { actionId: string; verb: 'confirm' | 'cancel' | 'undo' }) =>
      resolveAction(actionId, verb),
    onSuccess: refreshAllData,
  });
}

export function useDeleteConversation() {
  return useMutation({
    mutationFn: async (id: string) => {
      unwrapMaybe(await supabase.from('conversations').delete().eq('id', id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chatKeys.conversations }),
  });
}

export function useMemories() {
  return useQuery({
    queryKey: chatKeys.memories,
    queryFn: async (): Promise<Memory[]> =>
      unwrap(await supabase.from('ai_memories').select('*').order('created_at', { ascending: false })),
  });
}

export function useDeleteMemory() {
  return useMutation({
    mutationFn: async (id: string) => {
      unwrapMaybe(await supabase.from('ai_memories').delete().eq('id', id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chatKeys.memories }),
  });
}

/** Total AI cost since the first of this month, in USD. */
export function useMonthlySpend() {
  return useQuery({
    queryKey: chatKeys.spend,
    queryFn: async (): Promise<{ usd: number; calls: number }> => {
      const start = new Date();
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      const rows = unwrap(
        await supabase.from('ai_usage').select('cost_usd').gte('created_at', start.toISOString()),
      );
      return { usd: rows.reduce((sum, row) => sum + Number(row.cost_usd), 0), calls: rows.length };
    },
  });
}
