-- UniPilot core schema: semesters, courses, schedule, attendance, grades.
-- Every row belongs to one user and is protected by row-level security.

create type semester_period_kind as enum ('holiday', 'exam_week', 'break');
create type attendance_status as enum ('attended', 'absent');
create type grade_component_kind as enum (
  'midterm', 'final', 'homework', 'attendance', 'class_performance',
  'project', 'lab', 'quiz', 'other'
);
create type assessment_kind as enum ('exam', 'homework', 'project', 'lab', 'quiz', 'other');

-- One row per user, created on sign-up.
create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  timezone text not null default 'Europe/Istanbul',
  default_absence_limit smallint not null default 5 check (default_absence_limit > 0),
  -- [{ "name": "Midterm", "kind": "midterm", "weight": 15 }, ...]
  grade_template jsonb not null default '[
    {"name": "Midterm", "kind": "midterm", "weight": 15},
    {"name": "Homework", "kind": "homework", "weight": 15},
    {"name": "Attendance", "kind": "attendance", "weight": 10},
    {"name": "Class performance", "kind": "class_performance", "weight": 10},
    {"name": "Final", "kind": "final", "weight": 50}
  ]'::jsonb,
  -- Ordered high to low: [{ "letter": "AA", "min": 90, "points": 4.0 }, ...]
  letter_scale jsonb not null default '[
    {"letter": "AA", "min": 90, "points": 4.0},
    {"letter": "BA", "min": 85, "points": 3.5},
    {"letter": "BB", "min": 80, "points": 3.0},
    {"letter": "CB", "min": 75, "points": 2.5},
    {"letter": "CC", "min": 70, "points": 2.0},
    {"letter": "DC", "min": 65, "points": 1.5},
    {"letter": "DD", "min": 60, "points": 1.0},
    {"letter": "FF", "min": 0, "points": 0.0}
  ]'::jsonb,
  morning_summary_lead_minutes smallint not null default 60,
  morning_summary_fallback_time time not null default '09:00',
  quiet_hours_start time,
  quiet_hours_end time,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table semesters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

-- Only one active (non-archived) semester per user.
create unique index semesters_one_active_per_user on semesters (user_id) where archived_at is null;

-- Holidays, exam weeks and breaks from the academic calendar.
create table semester_periods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  semester_id uuid not null references semesters (id) on delete cascade,
  kind semester_period_kind not null,
  name text not null,
  start_date date not null,
  end_date date not null check (end_date >= start_date)
);

create table courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  semester_id uuid not null references semesters (id) on delete cascade,
  code text,
  name text not null,
  instructor text,
  credits numeric(4, 1) check (credits >= 0),
  color text,
  absence_limit smallint not null default 5 check (absence_limit > 0),
  -- Null means the profile's letter scale applies.
  letter_scale jsonb,
  created_at timestamptz not null default now()
);

-- Weekly recurring class meetings. weekday: 1 = Monday ... 7 = Sunday.
create table course_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  course_id uuid not null references courses (id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  start_time time not null,
  end_time time not null check (end_time > start_time),
  room text,
  label text
);

-- One row per session occurrence the user answered. One meeting = one absence.
create table attendance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  course_id uuid not null references courses (id) on delete cascade,
  session_id uuid not null references course_sessions (id) on delete cascade,
  occurred_on date not null,
  status attendance_status not null,
  created_at timestamptz not null default now(),
  unique (session_id, occurred_on)
);

-- Weighted parts of a course grade.
-- Single-score components (attendance, class performance) store score directly;
-- multi-item components (homework, exams) average their assessments.
create table grade_components (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  course_id uuid not null references courses (id) on delete cascade,
  name text not null,
  kind grade_component_kind not null,
  weight numeric(5, 2) not null check (weight >= 0 and weight <= 100),
  score numeric(5, 2) check (score >= 0 and score <= 100),
  position smallint not null default 0
);

-- Exams, homework, projects, labs: anything with a date and an optional score.
create table assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  course_id uuid not null references courses (id) on delete cascade,
  component_id uuid references grade_components (id) on delete set null,
  kind assessment_kind not null,
  title text not null,
  due_at timestamptz,
  location text,
  submitted boolean not null default false,
  score numeric(6, 2) check (score >= 0),
  max_score numeric(6, 2) not null default 100 check (max_score > 0),
  -- A makeup exam replaces the score of the exam it points to.
  replaces_assessment_id uuid references assessments (id) on delete set null,
  created_at timestamptz not null default now()
);

create index semester_periods_semester_idx on semester_periods (semester_id);
create index courses_semester_idx on courses (semester_id);
create index course_sessions_course_idx on course_sessions (course_id);
create index attendance_records_course_idx on attendance_records (course_id);
create index grade_components_course_idx on grade_components (course_id);
create index assessments_course_idx on assessments (course_id);
create index assessments_user_due_idx on assessments (user_id, due_at);

-- Row-level security: users see and change only their own rows.
alter table profiles enable row level security;
create policy "own profile" on profiles
  for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

do $$
declare
  t text;
begin
  foreach t in array array[
    'semesters', 'semester_periods', 'courses', 'course_sessions',
    'attendance_records', 'grade_components', 'assessments'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy "own rows" on %I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)',
      t
    );
    execute format('create index %I on %I (user_id)', t || '_user_idx', t);
  end loop;
end $$;

-- Create a profile row whenever a user signs up.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at
  before update on profiles
  for each row execute function public.touch_updated_at();
