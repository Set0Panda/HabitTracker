-- Calls every database function the app and the phone use, the way they really call them,
-- and fails the build on any error. Run after stubs.sql and schema.sql (twice, to prove it re-runs cleanly).
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;

insert into auth.users values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');

-- helper: run a statement and require that it fails with a message containing `want`
create function pg_temp.must_fail(stmt text, want text) returns void language plpgsql as $$
begin
  begin execute stmt; exception when others then
    if position(want in sqlerrm) = 0 then raise exception 'expected "%" from: %  but got: %', want, stmt, sqlerrm; end if;
    return;
  end;
  raise exception 'expected an error "%" from: %', want, stmt;
end $$;

-- device key, created as the signed-in user
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set role authenticated;
select public.bg_key_create() as key \gset
reset role;
set request.jwt.claim.sub = '';
select pg_temp.must_fail($$select public.bg_key_create()$$, 'not signed in');
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);

-- plain (unencrypted) background sync, called by the phone without a sign-in
set role anon;
select public.bg_sync(:'key', jsonb_build_object(current_date::text,
  '{"st":12345,"s":"7.5","w":"80.2","sc":"81","h":{"steps15k":1}}'::jsonb)) as n \gset
reset role;
do $$ declare d jsonb; begin
  select data into d from journal_days where day = current_date;
  if d->>'st' <> '12345' or d->>'s' <> '7.5' or d->'h'->>'steps15k' <> '1' then raise exception 'bg_sync wrote %', d; end if;
end $$;
select pg_temp.must_fail(format('select public.bg_sync(%L, %L)', repeat('0',64), '{}'), 'unknown key');
select pg_temp.must_fail(format('select public.bg_sync(%L, %L)', 'nope', '{}'), 'bad key');

-- encrypted journal: bg_sync refuses, bg_sync_box takes sealed boxes of every allowed size
insert into journal_keys(user_id,kid,salt,iter,wpw,rsalt,wrc,pub,wpriv)
  values ('11111111-1111-1111-1111-111111111111','k','s',1,'w','r','c','p','x');
select pg_temp.must_fail(format('select public.bg_sync(%L, %L)', :'key', '{}'), 'encrypted journal');
set role anon;
select public.bg_sync_box(:'key', repeat('A', 40));
select public.bg_sync_box(:'key', repeat('Ab+/', 2999) || 'AB==');   -- 12000 characters, the most allowed
reset role;
select pg_temp.must_fail(format('select public.bg_sync_box(%L, %L)', :'key', repeat('A', 39)), 'bad input');
select pg_temp.must_fail(format('select public.bg_sync_box(%L, %L)', :'key', repeat('A', 12001)), 'bad input');
select pg_temp.must_fail(format('select public.bg_sync_box(%L, %L)', :'key', repeat('A', 50) || '!'), 'bad input');
do $$ begin if (select count(*) from journal_inbox) <> 2 then raise exception 'inbox should hold 2 boxes'; end if; end $$;

-- privacy: another signed-in person sees none of it
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
set role authenticated;
do $$ begin
  if (select count(*) from journal_days) + (select count(*) from journal_inbox) + (select count(*) from journal_keys) <> 0
    then raise exception 'another user can see this journal'; end if;
end $$;
reset role;

-- turning background sync off, then deleting the account
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set role authenticated;
select public.bg_key_revoke();
select public.delete_my_account();
reset role;
do $$ begin
  if exists (select 1 from auth.users where id = '11111111-1111-1111-1111-111111111111')
     or exists (select 1 from journal_days) or exists (select 1 from journal_inbox) or exists (select 1 from bg_keys)
    then raise exception 'account delete left data behind'; end if;
end $$;
\echo ALL DATABASE CHECKS PASSED
