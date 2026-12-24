import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useResolveAction } from '@/lib/chat';
import {
  actionView,
  citationLabel,
  parseCitations,
  uniqueCitations,
  type AiAction,
  type ChatMessage as Message,
} from '@/lib/chat-format';
import { openFile, useFiles } from '@/lib/files';
import { radius, spacing, useColors } from '@/theme';

type ChatMessageProps = {
  message: Pick<Message, 'role' | 'content' | 'citations'>;
  actions: AiAction[];
};

export function ChatMessage({ message, actions }: ChatMessageProps) {
  const colors = useColors();
  const resolve = useResolveAction();
  const { data: files = [] } = useFiles();
  const mine = message.role === 'user';
  const citations = uniqueCitations(parseCitations(message.citations));

  function run(action: AiAction, verb: 'confirm' | 'cancel' | 'undo') {
    resolve.mutate(
      { actionId: action.id, verb },
      { onError: (error) => Alert.alert('Could not update', error.message) },
    );
  }

  function openCitation(fileId: string) {
    const file = files.find((item) => item.id === fileId);
    if (!file) return Alert.alert('File not found', 'It may have been deleted.');
    openFile(file).catch((error: Error) => Alert.alert('Could not open', error.message));
  }

  return (
    <View style={[styles.wrapper, mine ? styles.right : styles.left]}>
      <View style={[styles.bubble, { backgroundColor: mine ? colors.tint : colors.surface }]}>
        <Text color={mine ? 'onTint' : 'label'} selectable>
          {message.content}
        </Text>
      </View>

      {citations.length > 0 ? (
        <View style={styles.chips}>
          {citations.map((citation) => (
            <Pressable
              key={`${citation.file_id}-${citation.page}`}
              accessibilityRole="button"
              accessibilityLabel={`Open ${citationLabel(citation)}`}
              onPress={() => openCitation(citation.file_id)}
              style={({ pressed }) => [styles.chip, { backgroundColor: colors.fill }, pressed && styles.pressed]}>
              <Text variant="footnote" numberOfLines={1}>
                {citationLabel(citation)}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {actions.map((action) => {
        const view = actionView(action);
        return (
          <View key={action.id} style={[styles.action, { borderColor: colors.separator }]}>
            <Text variant="subheadline" color={view.kind === 'done' ? 'secondaryLabel' : 'label'} style={styles.actionLabel}>
              {view.kind === 'pending' ? 'Proposed: ' : view.kind === 'undoable' ? '✓ ' : ''}
              {view.label}
            </Text>
            {view.kind === 'pending' ? (
              <View style={styles.actionButtons}>
                <ActionButton title="Cancel" onPress={() => run(action, 'cancel')} disabled={resolve.isPending} />
                <ActionButton title="Confirm" filled onPress={() => run(action, 'confirm')} disabled={resolve.isPending} />
              </View>
            ) : view.kind === 'undoable' ? (
              <ActionButton title="Undo" onPress={() => run(action, 'undo')} disabled={resolve.isPending} />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function ActionButton({ title, onPress, filled, disabled }: { title: string; onPress: () => void; filled?: boolean; disabled?: boolean }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionButton,
        { backgroundColor: filled ? colors.tint : colors.fill },
        (pressed || disabled) && styles.pressed,
      ]}>
      <Text variant="footnote" color={filled ? 'onTint' : 'label'} style={styles.actionButtonText}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    maxWidth: '85%',
    gap: spacing.xs + 2,
  },
  left: {
    alignSelf: 'flex-start',
  },
  right: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  bubble: {
    borderRadius: radius.xl + 2,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm + 2,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  chip: {
    borderRadius: radius.lg,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    maxWidth: 240,
  },
  action: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    alignSelf: 'stretch',
  },
  actionLabel: {
    flexShrink: 1,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  actionButton: {
    alignSelf: 'flex-end',
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  actionButtonText: {
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.5,
  },
});
