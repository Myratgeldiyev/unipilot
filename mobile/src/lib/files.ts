import { useMutation, useQuery } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as WebBrowser from 'expo-web-browser';

import { indexFile, type IndexResult } from './api';
import { currentUserId, unwrap, unwrapMaybe } from './data';
import type { Tables } from './database.types';
import { safeFileName } from './file-labels';
import { queryClient } from './query-client';
import { supabase } from './supabase';

export type CourseFile = Tables<'course_files'>;

const BUCKET = 'course-files';
const filesKey = ['course_files'] as const;

/** Types the backend can read text from; anything else is still stored and can be opened. */
export const SUPPORTED_UPLOAD_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
];

export function useFiles() {
  return useQuery({
    queryKey: filesKey,
    queryFn: async (): Promise<CourseFile[]> =>
      unwrap(await supabase.from('course_files').select('*').order('created_at', { ascending: false })),
  });
}

function invalidateFiles() {
  return queryClient.invalidateQueries({ queryKey: filesKey });
}

export type UploadOutcome = {
  file: CourseFile;
  /** Present when reading worked; carries the AI's course suggestion for unsorted files. */
  index: IndexResult | null;
  indexError: string | null;
};

/** Let the user pick a file, store it, then ask the backend to read it. Returns null if they cancel. */
export async function pickAndUploadFile(courseId: string | null): Promise<UploadOutcome | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: SUPPORTED_UPLOAD_TYPES, copyToCacheDirectory: true });
  const asset = result.assets?.[0];
  if (result.canceled || !asset) return null;

  const userId = await currentUserId();
  const mimeType = asset.mimeType ?? 'application/octet-stream';
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeFileName(asset.name)}`;
  const bytes = await new File(asset.uri).arrayBuffer();

  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: mimeType });
  if (uploadError) throw new Error(uploadError.message);

  const file = unwrap(
    await supabase
      .from('course_files')
      .insert({
        user_id: userId,
        course_id: courseId,
        storage_path: path,
        name: asset.name,
        mime_type: mimeType,
        size_bytes: asset.size ?? bytes.byteLength,
      })
      .select()
      .single(),
  );
  await invalidateFiles();

  try {
    const index = await indexFile(file.id);
    return { file, index, indexError: null };
  } catch (error) {
    return { file, index: null, indexError: (error as Error).message };
  } finally {
    await invalidateFiles();
  }
}

export function useUploadFile() {
  return useMutation({ mutationFn: pickAndUploadFile });
}

export function useReindexFile() {
  return useMutation({
    mutationFn: (fileId: string) => indexFile(fileId),
    onSettled: invalidateFiles,
  });
}

export function useMoveFile() {
  return useMutation({
    mutationFn: async ({ fileId, courseId }: { fileId: string; courseId: string | null }) => {
      unwrapMaybe(await supabase.from('course_files').update({ course_id: courseId }).eq('id', fileId));
    },
    onSuccess: invalidateFiles,
  });
}

export function useDeleteFile() {
  return useMutation({
    mutationFn: async (file: CourseFile) => {
      const { error } = await supabase.storage.from(BUCKET).remove([file.storage_path]);
      if (error) throw new Error(error.message);
      unwrapMaybe(await supabase.from('course_files').delete().eq('id', file.id));
    },
    onSuccess: invalidateFiles,
  });
}

/** Open a file in the in-app browser through a short-lived signed link. */
export async function openFile(file: CourseFile) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(file.storage_path, 60 * 10);
  if (error || !data) throw new Error(error?.message ?? 'Could not open the file.');
  await WebBrowser.openBrowserAsync(data.signedUrl);
}
