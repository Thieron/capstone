-- Run on the disposable test database after chat-database.sql (or delete-reports.sql).
\set ON_ERROR_STOP on
\ir ../supabase/migrations/202611110002_ready_for_pickup.sql
insert into public.lost_reports(owner_id,title,description) values
('11111111-1111-1111-1111-111111111111','Pickup test','Test') returning id as report \gset
insert into public.search_requests(report_id,requester_id,status) values
(:'report','22222222-2222-2222-2222-222222222222','approved') returning id as request \gset
select set_config('test.pickup_report', :'report', false);
select set_config('test.pickup_request', :'request', false);
set role authenticated;
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
do $$ begin
  begin
    perform public.confirm_report_dropoff(current_setting('test.pickup_report')::uuid);
    raise exception 'TEST: outsider drop-off allowed';
  exception when raise_exception then
    if sqlerrm like 'TEST:%' then raise; end if;
  end;
end $$;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select public.confirm_report_dropoff(:'report');
select public.confirm_report_dropoff(:'report');
do $$ begin
  if not exists(select 1 from public.lost_reports where id=current_setting('test.pickup_report')::uuid and status='ready_for_pickup' and return_location='Newcomb Hall First-Floor Information Desk') then raise exception 'Pickup status/location missing'; end if;
  if (select count(*) from public.chat_messages where request_id=current_setting('test.pickup_request')::uuid) <> 1 then raise exception 'Notice missing or duplicated'; end if;
  begin
    perform public.reopen_report_search(current_setting('test.pickup_report')::uuid);
    raise exception 'TEST: nonowner reopened';
  exception when raise_exception then if sqlerrm like 'TEST:%' then raise; end if; end;
end $$;
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
do $$ begin
  begin
    insert into public.search_requests(report_id, requester_id) values(current_setting('test.pickup_report')::uuid, auth.uid());
    raise exception 'New joins allowed after drop-off';
  exception when insufficient_privilege then null; end;
end $$;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select public.reopen_report_search(:'report');
do $$ begin
  if not exists(select 1 from public.lost_reports where id=current_setting('test.pickup_report')::uuid and status='active' and return_location is null and expires_at>now()) then raise exception 'Reopen failed'; end if;
end $$;
select public.confirm_report_dropoff(:'report');
update public.lost_reports set status='resolved' where id=:'report';
reset role;
select 'Drop-off, retry, ownership, join blocking, reopen and recovery passed' as result;
