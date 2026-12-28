-- "Foods you eat & have at home" step of the assessment. Safe to re-run.
-- Run in Supabase Dashboard -> SQL Editor.
alter table public.user_diet_details
  add column if not exists foods_carbs    text[] not null default '{}' check (cardinality(foods_carbs)    <= 80),
  add column if not exists foods_proteins text[] not null default '{}' check (cardinality(foods_proteins) <= 80),
  add column if not exists foods_fats     text[] not null default '{}' check (cardinality(foods_fats)     <= 80),
  add column if not exists foods_vitamins text[] not null default '{}' check (cardinality(foods_vitamins) <= 80),
  add column if not exists foods_minerals text[] not null default '{}' check (cardinality(foods_minerals) <= 80),
  add column if not exists water_intake   text check (water_intake in ('lt1', '1_2', '2_3', 'gt3', 'not_sure')),
  add column if not exists foods_other    text check (char_length(foods_other) <= 1000);
