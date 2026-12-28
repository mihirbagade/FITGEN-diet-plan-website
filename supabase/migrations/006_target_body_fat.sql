-- Adds the optional "Target body fat (%)" answer to the assessment. Safe to re-run.
-- Run in Supabase Dashboard -> SQL Editor.
alter table public.user_diet_details
  add column if not exists target_body_fat_pct numeric(4,1) check (target_body_fat_pct between 3 and 60);
