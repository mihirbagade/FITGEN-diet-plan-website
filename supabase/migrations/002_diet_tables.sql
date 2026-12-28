-- Phase 3: assessment data, report history, AI usage tables + Row Level Security.
-- Run in Supabase Dashboard -> SQL Editor AFTER 001_profiles.sql. Safe to re-run.
-- Health information is sensitive: every table below is readable/writable ONLY by its owner.

------------------------------------------------------------------------------
-- user_diet_details: ONE row per user holding the latest assessment answers.
-- Columns are nullable so partially completed forms ("Save progress") can be stored.
------------------------------------------------------------------------------
create table if not exists public.user_diet_details (
  id      uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,

  -- A. Personal
  full_name         text check (char_length(full_name) <= 120),
  email             text check (char_length(email) <= 320),
  age               int           check (age between 18 and 100),
  gender            text          check (gender in ('female', 'male', 'other')),
  height_cm         numeric(5,1)  check (height_cm between 100 and 250),
  current_weight_kg numeric(5,1)  check (current_weight_kg between 30 and 300),
  target_weight_kg  numeric(5,1)  check (target_weight_kg between 30 and 300),

  -- B. Body composition (null = not provided; keys listed in measurements_unknown = "I don't know")
  body_fat_pct           numeric(4,1) check (body_fat_pct between 3 and 60),
  muscle_mass_kg         numeric(5,1) check (muscle_mass_kg between 10 and 150),
  waist_cm               numeric(5,1) check (waist_cm between 40 and 200),
  body_composition_notes text check (char_length(body_composition_notes) <= 1000),
  measurements_unknown   text[] not null default '{}',

  -- D. Activity and lifestyle
  activity_level     text check (activity_level in ('sedentary', 'light', 'moderate', 'very', 'extra')),
  activity_types     text[] not null default '{}',
  exercise_frequency int  check (exercise_frequency between 0 and 7),
  work_routine       text check (char_length(work_routine) <= 1000),
  sleep_hours        numeric(3,1) check (sleep_hours between 3 and 14),
  stress_level       text check (stress_level in ('low', 'moderate', 'high')),
  daily_schedule     text check (char_length(daily_schedule) <= 1000),

  -- E. Health (SENSITIVE)
  health_conditions       text[] not null default '{}',
  other_conditions        text check (char_length(other_conditions) <= 1000),
  nutritional_deficiencies text check (char_length(nutritional_deficiencies) <= 1000),
  medications             text check (char_length(medications) <= 1000),
  medical_history         text check (char_length(medical_history) <= 2000),
  needs_professional_review boolean not null default false,
  review_reasons          text[] not null default '{}',

  -- F. Goals
  fitness_goal     text check (fitness_goal in ('fat_loss', 'muscle_gain', 'maintenance', 'general_health', 'athletic', 'other')),
  goal_other       text check (char_length(goal_other) <= 300),
  goal_description text check (char_length(goal_description) <= 1000),

  -- G. Food preferences
  dietary_preference text check (dietary_preference in ('vegetarian', 'non_vegetarian')),
  allergies          text check (char_length(allergies) <= 1000),
  intolerances       text check (char_length(intolerances) <= 1000),
  foods_liked        text check (char_length(foods_liked) <= 1000),
  foods_disliked     text check (char_length(foods_disliked) <= 1000),
  foods_to_avoid     text check (char_length(foods_to_avoid) <= 1000),
  preferred_cuisine  text check (char_length(preferred_cuisine) <= 300),
  budget             text check (budget in ('low', 'medium', 'high')),
  food_availability  text check (char_length(food_availability) <= 1000),
  meals_per_day      int  check (meals_per_day between 2 and 6),

  -- H. Final preferences
  meal_timings            text check (char_length(meal_timings) <= 500),
  cooking_availability    text check (cooking_availability in ('daily', 'some_days', 'rarely')),
  eating_style            text check (eating_style in ('home', 'mixed', 'outside')),
  supplement_use          text check (char_length(supplement_use) <= 500),
  additional_instructions text check (char_length(additional_instructions) <= 1500),

  -- Progress / consent
  form_step               int  not null default 0,
  is_complete             boolean not null default false,
  health_data_consent_at  timestamptz,
  submitted_at            timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

drop trigger if exists user_diet_details_set_updated_at on public.user_diet_details;
create trigger user_diet_details_set_updated_at
  before update on public.user_diet_details
  for each row execute function public.set_updated_at();

alter table public.user_diet_details enable row level security;

drop policy if exists "diet_details_select_own" on public.user_diet_details;
create policy "diet_details_select_own" on public.user_diet_details
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "diet_details_insert_own" on public.user_diet_details;
create policy "diet_details_insert_own" on public.user_diet_details
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "diet_details_update_own" on public.user_diet_details;
create policy "diet_details_update_own" on public.user_diet_details
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "diet_details_delete_own" on public.user_diet_details;
create policy "diet_details_delete_own" on public.user_diet_details
  for delete to authenticated using (auth.uid() = user_id);

------------------------------------------------------------------------------
-- diet_plan_history: one immutable row per generated report. Never overwritten.
-- No INSERT/UPDATE policy for users: reports are written by the server (Netlify
-- function using the service-role key) in Phase 4. Users may read and delete their own.
------------------------------------------------------------------------------
create table if not exists public.diet_plan_history (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references auth.users (id) on delete cascade,
  diet_details_snapshot jsonb not null,
  generated_plan        jsonb not null,
  created_at            timestamptz not null default now()
);
create index if not exists diet_plan_history_user_created_idx
  on public.diet_plan_history (user_id, created_at desc);

alter table public.diet_plan_history enable row level security;

drop policy if exists "plan_history_select_own" on public.diet_plan_history;
create policy "plan_history_select_own" on public.diet_plan_history
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "plan_history_delete_own" on public.diet_plan_history;
create policy "plan_history_delete_own" on public.diet_plan_history
  for delete to authenticated using (auth.uid() = user_id);

------------------------------------------------------------------------------
-- ai_usage: daily AI message counter per user (India calendar day).
-- Users can only READ it. Reservation/release is done by secure functions in Phase 6.
------------------------------------------------------------------------------
create table if not exists public.ai_usage (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  usage_date    date not null,
  messages_used int  not null default 0 check (messages_used >= 0 and messages_used <= 20),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, usage_date)
);

drop trigger if exists ai_usage_set_updated_at on public.ai_usage;
create trigger ai_usage_set_updated_at
  before update on public.ai_usage
  for each row execute function public.set_updated_at();

alter table public.ai_usage enable row level security;

drop policy if exists "ai_usage_select_own" on public.ai_usage;
create policy "ai_usage_select_own" on public.ai_usage
  for select to authenticated using (auth.uid() = user_id);
