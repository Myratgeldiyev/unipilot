-- Default user_id to the caller, like the newer tables. The backend's assistant tools insert rows
-- without naming the user; RLS still checks that user_id matches the caller.
alter table semesters alter column user_id set default auth.uid();
alter table semester_periods alter column user_id set default auth.uid();
alter table courses alter column user_id set default auth.uid();
alter table course_sessions alter column user_id set default auth.uid();
alter table attendance_records alter column user_id set default auth.uid();
alter table grade_components alter column user_id set default auth.uid();
alter table assessments alter column user_id set default auth.uid();
