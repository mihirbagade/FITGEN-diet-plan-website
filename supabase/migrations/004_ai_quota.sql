-- Phase 6: AI assistant quota, rate limit and single-flight lock, enforced IN THE DATABASE.
-- Run in Supabase Dashboard -> SQL Editor AFTER 001-003. Safe to re-run.
--
-- Rules (all decided here, never in the browser):
--   * 20 user messages per India calendar day (Asia/Kolkata), across all chats/sessions.
--   * Max 5 messages per rolling minute per user.
--   * Max 1 request in flight per user (a stuck request auto-expires after 90 s).
--   * A reservation that fails on the AI side is released, so it does not use up quota.
-- Reservation takes a row lock on the user's ai_usage row, so simultaneous requests are serialised
-- and can never exceed the limit (messages_used also has a CHECK <= 20 as a final backstop).

------------------------------------------------------------------------------
-- One row per reserved message; used for rate limiting, the in-flight lock and safe release.
------------------------------------------------------------------------------
create table if not exists public.ai_message_log (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  usage_date date not null,
  created_at timestamptz not null default now(),
  finished   boolean not null default false,
  released   boolean not null default false
);
create index if not exists ai_message_log_user_time_idx on public.ai_message_log (user_id, created_at desc);
alter table public.ai_message_log enable row level security;  -- no policies: only server functions touch it

------------------------------------------------------------------------------
-- reserve_ai_message: atomically checks every limit and, if allowed, counts the message.
-- Callable ONLY with the service-role key (from the Netlify function).
------------------------------------------------------------------------------
drop function if exists public.reserve_ai_message(uuid);
create function public.reserve_ai_message(p_user uuid)
returns table (allowed boolean, reason text, used int, remaining int, retry_after int, log_id uuid, reset_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  c_limit constant int := 20;
  c_rate  constant int := 5;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_reset timestamptz := ((v_today + 1)::timestamp at time zone 'Asia/Kolkata');
  v_row   public.ai_usage%rowtype;
  v_recent int;
  v_oldest timestamptz;
  v_log   uuid;
begin
  insert into public.ai_usage (user_id, usage_date, messages_used)
  values (p_user, v_today, 0)
  on conflict (user_id, usage_date) do nothing;

  -- Row lock: concurrent reservations for the same user wait here, one at a time.
  select * into v_row from public.ai_usage where user_id = p_user and usage_date = v_today for update;

  if v_row.messages_used >= c_limit then
    return query select false, 'quota_exceeded'::text, v_row.messages_used, 0,
      greatest(1, ceil(extract(epoch from (v_reset - now())))::int), null::uuid, v_reset;
    return;
  end if;

  if exists (
    select 1 from public.ai_message_log l
    where l.user_id = p_user and not l.finished and not l.released and l.created_at > now() - interval '90 seconds'
  ) then
    return query select false, 'busy'::text, v_row.messages_used, c_limit - v_row.messages_used, 5, null::uuid, v_reset;
    return;
  end if;

  select count(*), min(l.created_at) into v_recent, v_oldest
  from public.ai_message_log l
  where l.user_id = p_user and not l.released and l.created_at > now() - interval '1 minute';

  if v_recent >= c_rate then
    return query select false, 'rate_limited'::text, v_row.messages_used, c_limit - v_row.messages_used,
      greatest(1, ceil(60 - extract(epoch from (now() - v_oldest)))::int), null::uuid, v_reset;
    return;
  end if;

  update public.ai_usage set messages_used = messages_used + 1 where id = v_row.id returning * into v_row;
  insert into public.ai_message_log (user_id, usage_date) values (p_user, v_today) returning id into v_log;

  return query select true, 'ok'::text, v_row.messages_used, c_limit - v_row.messages_used, 0, v_log, v_reset;
end;
$$;

------------------------------------------------------------------------------
-- finish_ai_message: marks a successful request as done (clears the in-flight lock).
-- release_ai_message: AI call failed -> give the reserved message back (once only).
------------------------------------------------------------------------------
drop function if exists public.finish_ai_message(uuid, uuid);
create function public.finish_ai_message(p_user uuid, p_log uuid)
returns void language sql security definer set search_path = public as $$
  update public.ai_message_log set finished = true where id = p_log and user_id = p_user;
$$;

drop function if exists public.release_ai_message(uuid, uuid);
create function public.release_ai_message(p_user uuid, p_log uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_date date;
begin
  update public.ai_message_log set released = true, finished = true
  where id = p_log and user_id = p_user and not released
  returning usage_date into v_date;
  if found then
    update public.ai_usage set messages_used = greatest(messages_used - 1, 0)
    where user_id = p_user and usage_date = v_date;
  end if;
end;
$$;

------------------------------------------------------------------------------
-- get_ai_quota: lets a signed-in user see THEIR OWN remaining messages (read-only).
------------------------------------------------------------------------------
drop function if exists public.get_ai_quota();
create function public.get_ai_quota()
returns table (used int, remaining int, reset_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_used int;
begin
  if auth.uid() is null then return; end if;
  select coalesce(max(u.messages_used), 0) into v_used from public.ai_usage u where u.user_id = auth.uid() and u.usage_date = v_today;
  return query select v_used, greatest(20 - v_used, 0), ((v_today + 1)::timestamp at time zone 'Asia/Kolkata');
end;
$$;

------------------------------------------------------------------------------
-- Permissions: browser users may NOT reserve/release (that would let them tamper with quota).
------------------------------------------------------------------------------
revoke all on function public.reserve_ai_message(uuid) from public, anon, authenticated;
revoke all on function public.finish_ai_message(uuid, uuid) from public, anon, authenticated;
revoke all on function public.release_ai_message(uuid, uuid) from public, anon, authenticated;
grant execute on function public.reserve_ai_message(uuid) to service_role;
grant execute on function public.finish_ai_message(uuid, uuid) to service_role;
grant execute on function public.release_ai_message(uuid, uuid) to service_role;

revoke all on function public.get_ai_quota() from public, anon;
grant execute on function public.get_ai_quota() to authenticated;
