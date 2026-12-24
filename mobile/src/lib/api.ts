import type {
  CalendarExtraction,
  DocumentKind,
  ScheduleExtraction,
  SyllabusExtraction,
} from './document-import';
import { supabase } from './supabase';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

export class ApiError extends Error {}

type Extractions = {
  schedule: ScheduleExtraction;
  syllabus: SyllabusExtraction;
  academic_calendar: CalendarExtraction;
};

export type PickedFile = { uri: string; name: string; mimeType: string };

async function accessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ApiError('You are signed out. Sign in again.');
  return token;
}

/** Upload a photo or PDF and get back what the AI read from it. Nothing is saved yet. */
export async function extractDocument<K extends DocumentKind>(kind: K, file: PickedFile): Promise<Extractions[K]> {
  if (!API_URL) throw new ApiError('The assistant server is not set up yet (EXPO_PUBLIC_API_URL).');

  const form = new FormData();
  // React Native's FormData takes a file descriptor object instead of a Blob.
  form.append('file', { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);

  let response: Response;
  try {
    response = await fetch(`${API_URL}/extract/${kind}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${await accessToken()}` },
      body: form,
    });
  } catch {
    throw new ApiError('Could not reach the assistant. Check your connection and try again.');
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { detail?: unknown } | null;
    throw new ApiError(typeof body?.detail === 'string' ? body.detail : `Something went wrong (${response.status}).`);
  }
  const body = (await response.json()) as { data: Extractions[K] };
  return body.data;
}
