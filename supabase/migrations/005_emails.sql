-- Phase 7: email log (duplicate prevention) + per-user email preference.
-- Run in Supabase Dashboard -> SQL Editor AFTER 001-004. Safe to re-run.

-- Users can switch non-essential emails off in Settings. (profiles already lets a user update only their own row.)
alter table public.profiles add column if not exists email_notifications boolean not null default true;

------------------------------------------------------------------------------
-- email_events: one row per email we have sent (or tried to send).
-- The unique key (user_id, kind, dedupe_key) is what stops duplicates, e.g.
--   welcome          -> dedupe_key 'once'            (only ever one welcome email per user)
--   plan_created     -> dedupe_key = the report id   (one email per report)
--   profile_updated  -> dedupe_key = the India date  (at most one per day)
-- Server only: RLS is on with NO policies, so browsers cannot read or write it.
------------------------------------------------------------------------------
create table if not exists public.email_events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('welcome', 'plan_created', 'profile_updated')),
  dedupe_key  text not null check (char_length(dedupe_key) between 1 and 100),
  status      text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  error_code  text check (char_length(error_code) <= 60),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, kind, dedupe_key)
);
create index if not exists email_events_user_idx on public.email_events (user_id, created_at desc);

drop trigger if exists email_events_set_updated_at on public.email_events;
create trigger email_events_set_updated_at
  before update on public.email_events
  for each row execute function public.set_updated_at();

alter table public.email_events enable row level security;
