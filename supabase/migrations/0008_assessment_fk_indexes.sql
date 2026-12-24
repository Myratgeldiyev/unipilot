-- Cover the remaining foreign keys flagged by the Supabase performance advisor.
create index assessments_component_idx on assessments (component_id);
create index assessments_replaces_idx on assessments (replaces_assessment_id);
