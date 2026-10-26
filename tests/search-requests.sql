-- Run after reports-database.sql and report-owner-names.sql on a disposable database.
\set ON_ERROR_STOP on
\ir ../supabase/migrations/202610210002_search_requests.sql
insert into auth.users(id, raw_user_meta_data) values
 ('33333333-3333-3333-3333-333333333333', '{"full_name":"Taylor Smith"}');
update public.lost_reports set status = 'active', expires_at = now() + interval '1 day' where title = 'Lost keys';
update auth.users set raw_user_meta_data = '{"full_name":"Alex Chen"}' where id = '22222222-2222-2222-2222-222222222222';
set role authenticated;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
insert into public.search_requests(report_id, requester_id)
select id, auth.uid() from public.lost_reports where title = 'Lost keys';
do $$ declare n integer; begin
  if not exists (select 1 from public.search_requests where requester_name = 'Alex Chen' and status = 'pending') then
    raise exception 'Request name/status incorrect'; end if;
  update public.search_requests set status = 'approved';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'Requester approved themselves'; end if;
  begin
    insert into public.search_requests(report_id, requester_id)
    select id, auth.uid() from public.lost_reports where title = 'Lost keys';
    raise exception 'Duplicate request allowed';
  exception when unique_violation then null; end;
  begin
    insert into public.search_requests(report_id, requester_id)
    select id, '33333333-3333-3333-3333-333333333333' from public.lost_reports where title = 'Lost keys';
    raise exception 'Identity spoofing allowed';
  exception when insufficient_privilege then null; end;
end $$;
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
do $$ begin
  if exists (select 1 from public.search_requests) then raise exception 'Unrelated user sees requests'; end if;
end $$;
insert into public.search_requests(report_id, requester_id)
select id, auth.uid() from public.lost_reports where title = 'Lost keys';
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ begin
  if (select count(*) from public.search_requests) <> 2 then raise exception 'Owner cannot see all requests'; end if;
  begin
    insert into public.search_requests(report_id, requester_id)
    select id, auth.uid() from public.lost_reports where title = 'Lost keys';
    raise exception 'Owner can join own search';
  exception when insufficient_privilege then null; end;
end $$;
update public.search_requests set status = 'approved' where requester_id = '22222222-2222-2222-2222-222222222222';
update public.search_requests set status = 'declined' where requester_id = '33333333-3333-3333-3333-333333333333';
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  if not exists (select 1 from public.search_requests where status = 'approved') then raise exception 'Requester cannot see approval'; end if;
  if (select count(*) from public.search_requests) <> 1 then raise exception 'Requester sees others'; end if;
end $$;
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
do $$ begin
  if not exists (select 1 from public.search_requests where status = 'declined') then raise exception 'Decline not persisted'; end if;
end $$;
reset role;
select 'Search request identity, privacy, owner decisions and persistence passed' as result;
