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

-- ============ Background watch sync (Android app) ============
-- The phone's hourly background job can't use your sign-in (that would fight the app over the session), so it gets a
-- separate device key instead. Only a hash of the key is stored. The key can do exactly one thing: call bg_sync below,
-- which fills watch data (steps, sleep, weight, steps-habit ticks) into the last week of YOUR journal, following the same
-- rules as the app: it never overwrites anything you typed. Turning background sync off, signing out or deleting the
-- account removes the key.
create table if not exists public.bg_keys (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  key_hash   text not null,
  created_at timestamptz not null default now()
);
alter table public.bg_keys enable row level security;   -- no policies: only the functions below can touch it

create or replace function public.bg_key_create()
returns text language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  k := replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');   -- 64 hex characters
  insert into bg_keys(user_id, key_hash) values (auth.uid(), encode(sha256(convert_to(k,'UTF8')),'hex'))
  on conflict (user_id) do update set key_hash = excluded.key_hash, created_at = now();
  return k;
end $$;

create or replace function public.bg_key_revoke()
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from bg_keys where user_id = auth.uid();
end $$;

create or replace function public.bg_sync(p_key text, p_days jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare
  uid uuid; k text; v jsonb; cur jsonb; nd jsonb; hs jsonb; t record; f text; dd date; ch boolean; n int := 0;
  oldv numeric; newv numeric;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{64}$' then raise exception 'bad key'; end if;
  select b.user_id into uid from bg_keys b where b.key_hash = encode(sha256(convert_to(p_key,'UTF8')),'hex');
  if uid is null then raise exception 'unknown key'; end if;
  -- an encrypted journal can't be read by the server, so it can't merge into it: newer apps use bg_sync_box below
  if exists (select 1 from journal_keys j where j.user_id = uid) then raise exception 'encrypted journal: update the Android app'; end if;
  if jsonb_typeof(p_days) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_days)) > 8 then
    raise exception 'bad input';
  end if;
  for k, v in select * from jsonb_each(p_days) loop
    if k !~ '^\d{4}-\d{2}-\d{2}$' or jsonb_typeof(v) is distinct from 'object' then continue; end if;
    dd := k::date;
    if dd < current_date - 8 or dd > current_date + 1 then continue; end if;
    select j.data into cur from journal_days j where j.user_id = uid and j.day = dd for update;
    nd := coalesce(cur, '{"w":"","h":{},"s":"","sc":"","m":""}'::jsonb);
    if jsonb_typeof(nd->'h') is distinct from 'object' then nd := jsonb_set(nd, '{h}', '{}'::jsonb); end if;
    hs := case when jsonb_typeof(nd->'hs') = 'object' then nd->'hs' else '{}'::jsonb end;
    ch := false;
    -- steps belong to the watch alone. A day the app filled from Samsung Health itself (marked 2) keeps Samsung's count;
    -- only today's can still go up, so steps keep moving while the app is closed
    if coalesce(v->>'st','') ~ '^\d{1,6}$' and (v->>'st')::int > 0 and coalesce(nd->>'st','') <> (v->>'st')
       and (coalesce(hs->>'st','') <> '2'
            or (dd = current_date and (v->>'st')::int > coalesce(nullif(nd->>'st','')::numeric, 0))) then
      nd := jsonb_set(nd, '{st}', to_jsonb((v->>'st')::int)); ch := true;
    end if;
    -- sleep hours, weight, estimated sleep score: only into empty boxes, or ones the watch filled before
    -- (a Samsung score, marked 2, is never replaced by an estimate)
    foreach f in array array['s','w','sc'] loop
      if coalesce(v->>f,'') ~ '^\d{1,3}(\.\d{1,2})?$'
         and (coalesce(nd->>f,'') = '' or coalesce(hs->>f,'') = '1')
         and coalesce(nd->>f,'') <> (v->>f) then
        nd := jsonb_set(nd, array[f], to_jsonb(v->>f)); hs := jsonb_set(hs, array[f], '1'::jsonb); ch := true;
      end if;
    end loop;
    -- steps habits reached: tick them (never lowers a value that's already there)
    if jsonb_typeof(v->'h') = 'object' then
      for t in select * from jsonb_each(v->'h') loop
        if t.key !~ '^[A-Za-z0-9_-]{1,40}$' or jsonb_typeof(t.value) <> 'number' then continue; end if;
        newv := (t.value)::text::numeric;
        if newv < 1 or newv > 9999 then continue; end if;
        oldv := case jsonb_typeof(nd->'h'->t.key) when 'number' then (nd->'h'->>t.key)::numeric
                  when 'boolean' then case when (nd->'h'->>t.key) = 'true' then 1 else 0 end else 0 end;
        if oldv < newv then nd := jsonb_set(nd, array['h',t.key], t.value, true); ch := true; end if;
      end loop;
    end if;
    if ch then
      nd := jsonb_set(nd, '{hs}', hs);
      nd := jsonb_set(nd, '{_t}', to_jsonb((extract(epoch from clock_timestamp())*1000)::bigint));
      insert into journal_days(user_id, day, data, updated_at) values (uid, dd, nd, now())
      on conflict (user_id, day) do update set data = excluded.data, updated_at = now();
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

revoke all on function public.bg_key_create() from public, anon;
revoke all on function public.bg_key_revoke() from public, anon;
revoke all on function public.bg_sync(text, jsonb) from public;
grant execute on function public.bg_key_create() to authenticated;
grant execute on function public.bg_key_revoke() to authenticated;
grant execute on function public.bg_sync(text, jsonb) to anon, authenticated;


-- 7. End-to-end encryption -----------------------------------------------
-- The app encrypts every day and its settings on the device before uploading, so the database only ever holds
-- scrambled data. journal_keys holds that account's data key, itself locked twice: once with the person's password
-- and once with their recovery key. Neither the password nor the recovery key is ever stored, so whoever runs this
-- database can't unlock it.
create table if not exists public.journal_keys (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  v          int  not null default 1,
  kid        text not null,          -- short fingerprint of the data key, so a device can tell its copy is current
  salt       text not null,          -- password lock
  iter       int  not null,
  wpw        text not null,
  rsalt      text not null,          -- recovery-key lock
  wrc        text not null,
  pub        text not null,          -- public key: lets the phone's background sync seal watch data for this journal
  wpriv      text not null,          -- matching private key, locked with the data key
  updated_at timestamptz not null default now(),
  constraint journal_keys_size check (octet_length(salt||wpw||rsalt||wrc||pub||wpriv||kid) <= 4000)
);
alter table public.journal_keys enable row level security;
drop policy if exists "own keys" on public.journal_keys;
create policy "own keys" on public.journal_keys
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Background sync on an encrypted journal: the phone seals each batch of watch data with the journal's public key
-- and drops it here. Only the person's own devices can open it; the app merges it in and deletes it.
create table if not exists public.journal_inbox (
  id         bigserial primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  box        text not null check (octet_length(box) <= 12000),
  created_at timestamptz not null default now()
);
create index if not exists journal_inbox_user on public.journal_inbox(user_id, id);
alter table public.journal_inbox enable row level security;
drop policy if exists "own inbox read" on public.journal_inbox;
create policy "own inbox read" on public.journal_inbox for select to authenticated using (auth.uid() = user_id);
drop policy if exists "own inbox delete" on public.journal_inbox;
create policy "own inbox delete" on public.journal_inbox for delete to authenticated using (auth.uid() = user_id);

create or replace function public.bg_sync_box(p_key text, p_box text)
returns int language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{64}$' then raise exception 'bad key'; end if;
  select b.user_id into uid from bg_keys b where b.key_hash = encode(sha256(convert_to(p_key,'UTF8')),'hex');
  if uid is null then raise exception 'unknown key'; end if;
  if p_box is null or length(p_box) not between 40 and 12000 or p_box !~ '^[A-Za-z0-9+/=]+$' then raise exception 'bad input'; end if;
  insert into journal_inbox(user_id, box) values (uid, p_box);
  -- a phone that never opens the app again can't fill the database: keep the newest 300
  delete from journal_inbox where user_id = uid and id not in
    (select id from journal_inbox where user_id = uid order by id desc limit 300);
  return 1;
end $$;
revoke all on function public.bg_sync_box(text, text) from public;
grant execute on function public.bg_sync_box(text, text) to anon, authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.journal_inbox; exception when duplicate_object then null; end;
end $$;
