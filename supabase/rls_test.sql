-- Security self-test. Paste into Supabase SQL Editor and Run.
-- Pretends to be (a) a signed-in stranger and (b) a logged-out visitor, and tries to
-- read, insert, change and delete someone else's journal. Everything is rolled back,
-- so it changes nothing.
--
-- Result: a single row saying ALL CHECKS PASSED, or an error naming the check that failed.
-- (For a meaningful result, sign up and tick at least one habit first so there is a row to attack.)

begin;

select set_config('test.victim',
  coalesce((select user_id::text from public.journal_days limit 1), gen_random_uuid()::text), true);

-- ---------- A: a signed-in stranger ----------
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', gen_random_uuid()::text, 'role', 'authenticated')::text, true);

do $$
declare n int;
begin
  select count(*) into n from public.journal_days;
  if n > 0 then raise exception 'FAIL A1: stranger can read % day rows', n; end if;

  select count(*) into n from public.journal_config;
  if n > 0 then raise exception 'FAIL A2: stranger can read % config rows', n; end if;

  begin
    insert into public.journal_days(user_id, day, data)
      values (current_setting('test.victim')::uuid, date '2030-01-01', '{}'::jsonb);
    raise exception 'FAIL A3: stranger inserted a row into someone else''s journal';
  exception when insufficient_privilege then null;  -- expected: blocked by RLS
  end;

  update public.journal_days set data = '{"hacked":true}'::jsonb;
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FAIL A4: stranger modified % rows', n; end if;

  delete from public.journal_days;
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FAIL A5: stranger deleted % rows', n; end if;

  update public.journal_config set habits = '[]'::jsonb;
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FAIL A6: stranger modified % config rows', n; end if;
end $$;

-- ---------- B: logged-out visitor (public key only) ----------
reset role;
set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);

do $$
declare n int;
begin
  begin
    select count(*) into n from public.journal_days;
    if n > 0 then raise exception 'FAIL B1: logged-out visitor can read % day rows', n; end if;
  exception when insufficient_privilege then null;  -- also fine: no access at all
  end;
  begin
    select count(*) into n from public.journal_config;
    if n > 0 then raise exception 'FAIL B2: logged-out visitor can read % config rows', n; end if;
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
rollback;

select 'ALL CHECKS PASSED' as result;
