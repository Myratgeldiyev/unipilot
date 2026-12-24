import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';

export default function CoursesScreen() {
  return (
    <Screen>
      <EmptyState
        symbol={{ ios: 'books.vertical', android: 'menu_book', web: 'menu_book' }}
        title="No courses yet"
        message="Your courses will show up here with attendance, grades, homework and files."
      />
    </Screen>
  );
}
