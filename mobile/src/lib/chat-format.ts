import type { Json, Tables } from './database.types';

export type ChatMessage = Tables<'chat_messages'>;
export type AiAction = Tables<'ai_actions'>;
export type Citation = { file_id: string; file_name: string; page: number | null; excerpt: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Citations are stored as JSON; keep only well-formed entries. */
export function parseCitations(json: Json): Citation[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((entry) =>
    isRecord(entry) && typeof entry.file_id === 'string' && typeof entry.file_name === 'string'
      ? [
          {
            file_id: entry.file_id,
            file_name: entry.file_name,
            page: typeof entry.page === 'number' ? entry.page : null,
            excerpt: typeof entry.excerpt === 'string' ? entry.excerpt : '',
          },
        ]
      : [],
  );
}

export function citationLabel(citation: Citation): string {
  return citation.page ? `${citation.file_name} · p. ${citation.page}` : citation.file_name;
}

/** One chip per file and page, in the order the assistant used them. */
export function uniqueCitations(citations: Citation[]): Citation[] {
  const seen = new Set<string>();
  return citations.filter((citation) => {
    const key = `${citation.file_id}|${citation.page}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export type ActionView =
  | { kind: 'pending'; label: string }
  | { kind: 'undoable'; label: string }
  | { kind: 'done'; label: string };

/** How an assistant action appears under its reply. */
export function actionView(action: Pick<AiAction, 'status' | 'operation' | 'summary'>): ActionView {
  switch (action.status) {
    case 'pending':
      return { kind: 'pending', label: action.summary };
    case 'applied':
      return action.operation === 'create'
        ? { kind: 'undoable', label: action.summary }
        : { kind: 'undoable', label: `${action.summary} — confirmed` };
    case 'cancelled':
      return { kind: 'done', label: `${action.summary} — cancelled` };
    default:
      return { kind: 'done', label: `${action.summary} — undone` };
  }
}

export function formatCost(usd: number): string {
  return usd < 0.01 ? '< $0.01' : `$${usd.toFixed(2)}`;
}
