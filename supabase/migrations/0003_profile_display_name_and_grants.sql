-- Copy the display name given at sign-up into the profile.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''));
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Supabase is making Data API grants opt-in; grant signed-in users explicitly. RLS still limits rows.
grant select, insert, update, delete on
  public.profiles, public.semesters, public.semester_periods, public.courses,
  public.course_sessions, public.attendance_records, public.grade_components, public.assessments
  to authenticated;
