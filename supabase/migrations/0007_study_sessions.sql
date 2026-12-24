-- Study sessions from exam prep plans, shown in Today and Calendar.
create table study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null references courses (id) on delete cascade,
  assessment_id uuid references assessments (id) on delete cascade,
  study_date date not null,
  start_time time not null,
  duration_minutes smallint not null check (duration_minutes between 10 and 480),
  topic text not null,
  tasks text,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create index study_sessions_user_date_idx on study_sessions (user_id, study_date);
create index study_sessions_course_idx on study_sessions (course_id);
create index study_sessions_assessment_idx on study_sessions (assessment_id);

alter table study_sessions enable row level security;
create policy "own rows" on study_sessions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on study_sessions to authenticated;
