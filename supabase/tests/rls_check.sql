-- Row-level security smoke test. Run in the Supabase SQL editor; everything is rolled back.
-- Every row of the final result should have ok = true.
begin;

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-a@test.local', '{"display_name":"Alice"}', now(), now()),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-b@test.local', '{}', now(), now());

create temp table results (check_name text, ok boolean) on commit drop;
grant all on results to authenticated;

insert into results select 'profile created with name', (select display_name = 'Alice' from public.profiles where id = '11111111-1111-1111-1111-111111111111');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
insert into public.semesters (user_id, name, start_date, end_date) values ('11111111-1111-1111-1111-111111111111', 'A sem', '2027-02-15', '2027-06-04');
insert into public.courses (user_id, semester_id, name) select '11111111-1111-1111-1111-111111111111', id, 'A course' from public.semesters;
insert into results select 'A sees own course', (select count(*) = 1 from public.courses);

select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
insert into results select 'B cannot see A courses', (select count(*) = 0 from public.courses);
insert into results select 'B cannot see A semester', (select count(*) = 0 from public.semesters);
insert into results select 'B sees only own profile', (select count(*) = 1 from public.profiles);
with changed as (update public.courses set name = 'hacked' returning 1)
insert into results select 'B cannot update A course', (select count(*) = 0 from changed);
insert into results select 'B file search sees nothing', (select count(*) = 0 from public.search_file_chunks('anything'));

reset role;
insert into results select 'A course untouched', (select name = 'A course' from public.courses where user_id = '11111111-1111-1111-1111-111111111111');
select * from results;

rollback;
