-- One row per Claude call, for the in-app spend tracker. Written by the backend with the user's own token.
create table ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  feature text not null,
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cost_usd numeric(10, 6) not null default 0,
  created_at timestamptz not null default now()
);

create index ai_usage_user_created_idx on ai_usage (user_id, created_at desc);

alter table ai_usage enable row level security;
create policy "own usage" on ai_usage
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert on ai_usage to authenticated;
