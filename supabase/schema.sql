-- =====================================================================
-- Habit Tracker: database setup
--
-- Paste ALL of this into Supabase -> SQL Editor -> New query -> Run.
-- It is safe to run again whenever the app is updated: it creates what is
-- missing and replaces the rules and limits with the current versions.
-- It never deletes or changes anyone's journal entries.
-- (Supabase may warn about "destructive operations": that is just the
-- "drop ... if exists" lines that swap old rules for new ones.)
-- =====================================================================


-- 1. Tables ------------------------------------------------------------
-- One row per user for settings, one row per user per day for entries.

create table if not exists public.journal_config (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  habits     jsonb not null default '[]'::jsonb,
  mantras    jsonb not null default '{}'::jsonb,   -- also holds per-month habit plans and preferences
  updated_at timestamptz not null default now()
);

create table if not exists public.journal_days (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day        date not null,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);


-- 2. Privacy: each person can only touch their own rows ----------------

alter table public.journal_config enable row level security;
alter table public.journal_days   enable row level security;

drop policy if exists "own config" on public.journal_config;
create policy "own config" on public.journal_config
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own days" on public.journal_days;
create policy "own days" on public.journal_days
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);


-- 3. Storage limits: stop any one account filling the database ---------
-- A normal day is a few hundred bytes, so these are very generous.

alter table public.journal_days   drop constraint if exists journal_days_size;
alter table public.journal_days   drop constraint if exists journal_days_range;
alter table public.journal_config drop constraint if exists journal_config_size;

alter table public.journal_days
  add constraint journal_days_size  check (octet_length(data::text) <= 4000),
  add constraint journal_days_range check (day between date '2020-01-01' and date '2060-12-31');

alter table public.journal_config
  add constraint journal_config_size check (octet_length(habits::text) + octet_length(mantras::text) <= 60000);


-- 4. Live updates between your devices ---------------------------------

do $$ begin
  begin alter publication supabase_realtime add table public.journal_config; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.journal_days;   exception when duplicate_object then null; end;
end $$;

-- 5. Let a signed-in person delete their own account (their journal goes with it, via "on delete cascade").
--    The app's "Delete my account" button calls this. It only ever deletes the caller's own account.
create or replace function public.delete_my_account()
returns void
language sql
security definer
set search_path = public, auth
as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
