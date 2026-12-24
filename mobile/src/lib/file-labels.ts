import type { Tables } from './database.types';

type CourseFile = Tables<'course_files'>;

export function fileStatusLabel(file: Pick<CourseFile, 'status' | 'page_count' | 'error'>): string {
  switch (file.status) {
    case 'indexed':
      return file.page_count ? `${file.page_count} page${file.page_count === 1 ? '' : 's'} · Searchable` : 'Searchable';
    case 'indexing':
      return 'Reading…';
    case 'failed':
      return file.error ?? 'Could not be read';
    default:
      return 'Not searchable yet';
  }
}

/** Storage keys must be plain: keep letters, digits, dots, dashes and underscores. */
export function safeFileName(name: string): string {
  const cleaned = name
    // Turkish dotless/dotted i have no decomposed form, so map them before stripping accents.
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w.-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  return cleaned.slice(-80) || 'file';
}
