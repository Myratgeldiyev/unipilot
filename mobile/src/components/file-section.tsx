import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Alert } from 'react-native';

import { ListRow, ListSection } from '@/components/ui/list';
import type { Course } from '@/lib/schedule';
import { fileStatusLabel } from '@/lib/file-labels';
import {
  openFile,
  useDeleteFile,
  useMoveFile,
  useReindexFile,
  useUploadFile,
  type CourseFile,
} from '@/lib/files';
import { useColors } from '@/theme';

type FileSectionProps = {
  header: string;
  files: CourseFile[];
  /** Course new uploads go to; null uploads them as unsorted. */
  courseId: string | null;
  courses: Course[];
  footer?: string;
};

function fileSymbol(mimeType: string) {
  if (mimeType.startsWith('image/')) return { ios: 'photo', android: 'image', web: 'image' } as const;
  if (mimeType.includes('presentation')) return { ios: 'rectangle.on.rectangle', android: 'slideshow', web: 'slideshow' } as const;
  return { ios: 'doc.text', android: 'description', web: 'description' } as const;
}

export function FileSection({ header, files, courseId, courses, footer }: FileSectionProps) {
  const colors = useColors();
  const upload = useUploadFile();
  const move = useMoveFile();
  const remove = useDeleteFile();
  const reindex = useReindexFile();

  const showError = (title: string) => (error: Error) => Alert.alert(title, error.message);

  function offerSuggestion(file: CourseFile, suggestedId: string) {
    const course = courses.find((item) => item.id === suggestedId);
    if (!course) return;
    Alert.alert('File it under this course?', `"${file.name}" looks like ${course.name}.`, [
      { text: 'Not Now', style: 'cancel' },
      {
        text: `Move to ${course.name}`,
        onPress: () => move.mutate({ fileId: file.id, courseId: course.id }, { onError: showError('Could not move') }),
      },
    ]);
  }

  function handleUpload() {
    upload.mutate(courseId, {
      onSuccess: (outcome) => {
        if (!outcome) return;
        if (outcome.indexError) {
          Alert.alert('File saved', `It can be opened, but it isn't searchable yet: ${outcome.indexError}`);
        } else if (outcome.index?.suggested_course_id && courseId === null) {
          offerSuggestion(outcome.file, outcome.index.suggested_course_id);
        }
      },
      onError: showError('Could not upload'),
    });
  }

  function chooseCourse(file: CourseFile) {
    const options = courses.filter((course) => course.id !== file.course_id).slice(0, 8);
    Alert.alert('Move to…', undefined, [
      ...options.map((course) => ({
        text: course.name,
        onPress: () => move.mutate({ fileId: file.id, courseId: course.id }, { onError: showError('Could not move') }),
      })),
      ...(file.course_id
        ? [{ text: 'Unsorted', onPress: () => move.mutate({ fileId: file.id, courseId: null }) }]
        : []),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  function showActions(file: CourseFile) {
    Alert.alert(file.name, fileStatusLabel(file), [
      { text: 'Open', onPress: () => openFile(file).catch(showError('Could not open')) },
      ...(file.status === 'indexed'
        ? []
        : [
            {
              text: 'Read Again',
              onPress: () => reindex.mutate(file.id, { onError: showError('Could not read the file') }),
            },
          ]),
      { text: 'Move to Course', onPress: () => chooseCourse(file) },
      {
        text: 'Delete',
        style: 'destructive' as const,
        onPress: () => remove.mutate(file, { onError: showError('Could not delete') }),
      },
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  return (
    <ListSection header={header} footer={footer}>
      {files.map((file) => (
        <ListRow
          key={file.id}
          title={file.name}
          subtitle={fileStatusLabel(file)}
          leading={<SymbolView name={fileSymbol(file.mime_type)} size={20} tintColor={colors.secondaryLabel} />}
          accessory={file.status === 'indexing' ? <ActivityIndicator color={colors.secondaryLabel} /> : null}
          onPress={() => showActions(file)}
        />
      ))}
      <ListRow
        title={upload.isPending ? 'Uploading…' : 'Add File'}
        accessory={upload.isPending ? <ActivityIndicator color={colors.secondaryLabel} /> : null}
        onPress={upload.isPending ? undefined : handleUpload}
      />
    </ListSection>
  );
}
