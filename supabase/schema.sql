-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Every row belongs to one user and row-level security makes the database
-- refuse to show or change anyone else's rows.

create table if not exists public.journal_config (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  habits     jsonb not null default '[]'::jsonb,
  mantras    jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.journal_days (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day        date not null,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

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

-- Live updates between your devices.
do $$ begin
  begin alter publication supabase_realtime add table public.journal_config; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.journal_days;   exception when duplicate_object then null; end;
end $$;

-- Storage limits (see hardening.sql)

alter table public.journal_days   drop constraint if exists journal_days_size;
alter table public.journal_days   drop constraint if exists journal_days_range;
alter table public.journal_config drop constraint if exists journal_config_size;

alter table public.journal_days
  add constraint journal_days_size  check (octet_length(data::text) <= 4000),
  add constraint journal_days_range check (day between date '2020-01-01' and date '2060-12-31');

alter table public.journal_config
  add constraint journal_config_size check (octet_length(habits::text) + octet_length(mantras::text) <= 60000);
