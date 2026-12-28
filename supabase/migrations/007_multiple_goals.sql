-- Lets users pick several fitness goals. Safe to re-run.
-- Run in Supabase Dashboard -> SQL Editor.
-- fitness_goal (single) stays as the "primary" goal the calorie maths uses; fitness_goals holds everything the user ticked.
alter table public.user_diet_details
  add column if not exists fitness_goals text[] not null default '{}'
  check (fitness_goals <@ array['fat_loss', 'muscle_gain', 'maintenance', 'general_health', 'athletic', 'other']::text[]);

-- Existing users keep their current single goal.
update public.user_diet_details
  set fitness_goals = array[fitness_goal]
  where fitness_goal is not null and fitness_goals = '{}';
