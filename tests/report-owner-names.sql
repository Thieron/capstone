-- Run after reports-database.sql on the disposable local test database only.
\set ON_ERROR_STOP on
alter table auth.users add column raw_user_meta_data jsonb;
update auth.users set raw_user_meta_data = '{"full_name":"  Jane Doe  "}'
where id = '11111111-1111-1111-1111-111111111111';
update auth.users set raw_user_meta_data = '{"full_name":" ","name":"Alex Chen"}'
where id = '22222222-2222-2222-2222-222222222222';
\ir ../supabase/migrations/202610210001_report_owner_names.sql
do $$ begin
  if exists (select 1 from public.lost_reports where owner_name <> 'Jane Doe') then
    raise exception 'Existing report name was not backfilled';
  end if;
end $$;
set role authenticated;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
insert into public.lost_reports(title, description) values ('Wallet', 'Test name');
do $$ begin
  if not exists (select 1 from public.lost_reports where title = 'Wallet' and owner_name = 'Alex Chen') then
    raise exception 'New report did not capture its own submitter name';
  end if;
  begin
    update public.lost_reports set owner_name = 'Forged' where owner_id = auth.uid();
    raise exception 'Client can overwrite author attribution';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
update auth.users set raw_user_meta_data = '{}' where id = '22222222-2222-2222-2222-222222222222';
set role authenticated;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
insert into public.lost_reports(title, description) values ('No name', 'Test fallback');
reset role;
set role anon;
do $$ begin
  if not exists (select 1 from public.lost_reports where title = 'No name' and owner_name = 'Unknown user') then
    raise exception 'Guest-visible fallback missing';
  end if;
  if not exists (select 1 from public.lost_reports where title = 'Wallet' and owner_name = 'Alex Chen') then
    raise exception 'Snapshot changed after account metadata edit';
  end if;
end $$;
reset role;
select 'Owner name backfill, insert, fallback, snapshot and permissions passed' as result;
