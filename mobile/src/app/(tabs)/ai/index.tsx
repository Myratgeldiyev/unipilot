import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';

export default function AssistantScreen() {
  return (
    <Screen>
      <EmptyState
        symbol={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }}
        title="Your assistant"
        message="Ask about your schedule, add exams, or study from your own slides. Coming soon."
      />
    </Screen>
  );
}
