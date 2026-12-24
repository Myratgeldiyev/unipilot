import type {
  CalendarExtraction,
  DocumentKind,
  ScheduleExtraction,
  SyllabusExtraction,
} from './document-import';
import type { AiAction, ChatMessage } from './chat-format';
import type { StudyPlan } from './study';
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

async function post(path: string, init: RequestInit): Promise<Response> {
  if (!API_URL) throw new ApiError('The assistant server is not set up yet (EXPO_PUBLIC_API_URL).');
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      method: 'POST',
      headers: { ...init.headers, Authorization: `Bearer ${await accessToken()}` },
    });
  } catch {
    throw new ApiError('Could not reach the assistant. Check your connection and try again.');
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { detail?: unknown } | null;
    throw new ApiError(typeof body?.detail === 'string' ? body.detail : `Something went wrong (${response.status}).`);
  }
  return response;
}

export type IndexResult = {
  status: 'indexed';
  page_count: number | null;
  chunks: number;
  suggested_course_id: string | null;
};

/** Ask the backend to read an uploaded file so the assistant can search it. */
export async function indexFile(fileId: string): Promise<IndexResult> {
  const response = await post(`/files/${fileId}/index`, {});
  return (await response.json()) as IndexResult;
}

/** Upload a photo or PDF and get back what the AI read from it. Nothing is saved yet. */
export async function extractDocument<K extends DocumentKind>(kind: K, file: PickedFile): Promise<Extractions[K]> {
  const form = new FormData();
  // React Native's FormData takes a file descriptor object instead of a Blob.
  form.append('file', { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);

  const response = await post(`/extract/${kind}`, { body: form });
  const body = (await response.json()) as { data: Extractions[K] };
  return body.data;
}

export type ChatResult = {
  conversation_id: string;
  message: ChatMessage;
  actions: AiAction[];
};

/** Send a message to the assistant. Starts a new conversation when conversationId is null. */
export async function sendChat(message: string, conversationId: string | null): Promise<ChatResult> {
  const response = await post('/chat', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, conversation_id: conversationId }),
  });
  return (await response.json()) as ChatResult;
}

/** Confirm or cancel a change the assistant proposed, or undo one it made. */
export async function resolveAction(actionId: string, verb: 'confirm' | 'cancel' | 'undo'): Promise<AiAction> {
  const response = await post(`/chat/actions/${actionId}/${verb}`, {});
  return (await response.json()) as AiAction;
}

/** Draft an exam prep plan. Nothing is saved until the student accepts it. */
export async function makeStudyPlan(assessmentId: string): Promise<StudyPlan> {
  const response = await post(`/study-plan/${assessmentId}`, {});
  return (await response.json()) as StudyPlan;
}

export type CoachBrief = { date: string; headline: string; points: string[] };

/** Today's coach note (one short AI call; the app caches it for the day). */
export async function fetchCoachBrief(): Promise<CoachBrief> {
  const response = await post('/coach/brief', {});
  return (await response.json()) as CoachBrief;
}
