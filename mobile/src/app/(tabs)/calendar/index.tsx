import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';

export default function CalendarScreen() {
  return (
    <Screen>
      <EmptyState
        symbol={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
        title="Nothing scheduled"
        message="Your weekly classes, exams and holidays will appear here."
      />
    </Screen>
  );
}
