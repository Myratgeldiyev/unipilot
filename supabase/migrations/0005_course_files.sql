-- Course files (slides, PDFs, photos) and their searchable text.

-- Private bucket; each user's files live under "<user id>/".
insert into storage.buckets (id, name, public, file_size_limit)
values ('course-files', 'course-files', false, 52428800)
on conflict (id) do nothing;

create policy "own course files: read" on storage.objects
  for select to authenticated
  using (bucket_id = 'course-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own course files: upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'course-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own course files: update" on storage.objects
  for update to authenticated
  using (bucket_id = 'course-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own course files: delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'course-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

create type file_status as enum ('uploaded', 'indexing', 'indexed', 'failed');

create table course_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Null means "unsorted": not filed under a course yet.
  course_id uuid references courses (id) on delete set null,
  storage_path text not null unique,
  name text not null,
  mime_type text not null,
  size_bytes bigint not null default 0,
  page_count integer,
  status file_status not null default 'uploaded',
  error text,
  created_at timestamptz not null default now()
);

-- Text of each page or slide, split into passages the assistant can search and cite.
create table file_chunks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  file_id uuid not null references course_files (id) on delete cascade,
  chunk_index integer not null,
  page integer,
  content text not null,
  -- 'simple' works for both English and Turkish text (no language-specific stemming).
  tsv tsvector generated always as (to_tsvector('simple', content)) stored,
  unique (file_id, chunk_index)
);

create index course_files_user_idx on course_files (user_id);
create index course_files_course_idx on course_files (course_id);
create index file_chunks_user_idx on file_chunks (user_id);
create index file_chunks_file_idx on file_chunks (file_id);
create index file_chunks_tsv_idx on file_chunks using gin (tsv);

alter table course_files enable row level security;
alter table file_chunks enable row level security;
create policy "own rows" on course_files for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on file_chunks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on course_files, file_chunks to authenticated;

-- Ranked passages matching a question; runs with the caller's rights, so RLS limits it to their files.
create function public.search_file_chunks(query text, course uuid default null, max_results integer default 8)
returns table (
  chunk_id uuid,
  file_id uuid,
  file_name text,
  course_id uuid,
  page integer,
  content text,
  rank real
)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.id, f.id, f.name, f.course_id, c.page, c.content,
         ts_rank(c.tsv, websearch_to_tsquery('simple', query)) as rank
  from public.file_chunks c
  join public.course_files f on f.id = c.file_id
  where c.tsv @@ websearch_to_tsquery('simple', query)
    and (course is null or f.course_id = course)
  order by rank desc
  limit least(max_results, 20);
$$;

grant execute on function public.search_file_chunks(text, uuid, integer) to authenticated;
