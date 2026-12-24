-- Assistant: conversations, messages, long-term memory and the action log behind undo / confirmations.

create table conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default 'New chat',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create type chat_role as enum ('user', 'assistant');

create table chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  conversation_id uuid not null references conversations (id) on delete cascade,
  role chat_role not null,
  content text not null,
  -- [{ "file_id", "file_name", "page", "excerpt" }] for answers drawn from course files.
  citations jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- Facts the assistant keeps about the student ("prefers studying in the morning"). Viewable and deletable.
create table ai_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  content text not null check (length(content) between 1 and 500),
  created_at timestamptz not null default now()
);

create type ai_action_status as enum ('pending', 'applied', 'cancelled', 'undone');
create type ai_action_operation as enum ('create', 'update', 'delete');

-- Every change the assistant makes or proposes. Creates apply at once and can be undone;
-- updates and deletes wait as 'pending' until the student confirms them.
create table ai_actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  conversation_id uuid references conversations (id) on delete set null,
  message_id uuid references chat_messages (id) on delete set null,
  operation ai_action_operation not null,
  table_name text not null,
  record_id uuid,
  summary text not null,
  payload jsonb not null default '{}'::jsonb,
  previous jsonb,
  status ai_action_status not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index conversations_user_updated_idx on conversations (user_id, updated_at desc);
create index chat_messages_conversation_idx on chat_messages (conversation_id, created_at);
create index chat_messages_user_idx on chat_messages (user_id);
create index ai_memories_user_idx on ai_memories (user_id);
create index ai_actions_user_idx on ai_actions (user_id);
create index ai_actions_conversation_idx on ai_actions (conversation_id);
create index ai_actions_message_idx on ai_actions (message_id);

do $$
declare
  t text;
begin
  foreach t in array array['conversations', 'chat_messages', 'ai_memories', 'ai_actions'] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy "own rows" on %I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)',
      t
    );
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;
