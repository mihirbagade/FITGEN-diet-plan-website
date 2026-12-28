-- Phase 4: log of plan-generation attempts, used for server-side rate limiting.
-- Written ONLY by the Netlify function (service-role key). RLS is enabled with no policies,
-- so browser clients cannot read or write this table at all.
create table if not exists public.plan_generation_attempts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists plan_generation_attempts_user_time_idx
  on public.plan_generation_attempts (user_id, created_at desc);
alter table public.plan_generation_attempts enable row level security;
