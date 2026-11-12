-- Run after chat-database.sql on a disposable local database only.
\set ON_ERROR_STOP on
\ir ../supabase/migrations/202611110001_delete_reports.sql
set role authenticated;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ declare n integer; begin
  delete from public.lost_reports where title = 'Lost keys';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'Non-owner deleted report'; end if;
end $$;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ declare n integer; begin
  delete from public.lost_reports where title = 'Lost keys';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'Owner could not delete report'; end if;
end $$;
reset role;
do $$ begin
  if exists(select 1 from public.search_requests) or exists(select 1 from public.chat_messages) then
    raise exception 'Report children were not removed'; end if;
end $$;
set role authenticated;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
update public.lost_reports set status = 'resolved' where owner_id = auth.uid();
do $$ declare n integer; begin
  delete from public.lost_reports where owner_id = auth.uid() and status = 'resolved';
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Recovered reports could not be deleted'; end if;
end $$;
reset role;
select 'Owner-only deletion, cascade and recovered report checks passed' as result;
