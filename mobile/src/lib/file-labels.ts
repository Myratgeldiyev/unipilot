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
function stripAccents(text: string): string {
  try {
    return text.normalize('NFKD').replace(/[̀-ͯ]/g, '');
  } catch {
    // Some JavaScript engines ship without Unicode normalization; unsafe characters become "_" below anyway.
    return text;
  }
}

export function safeFileName(name: string): string {
  // Turkish dotless/dotted i have no decomposed form, so map them before stripping accents.
  const cleaned = stripAccents(name.replace(/ı/g, 'i').replace(/İ/g, 'I'))
    .replace(/[^\w.-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  return cleaned.slice(-80) || 'file';
}
