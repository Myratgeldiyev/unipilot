-- Applied once to the reused Supabase project to remove the previous (empty) consulting app schema.
-- Not needed on a fresh project.
drop schema if exists drizzle cascade;
