-- Run after ready-for-pickup.sql on the disposable local test database.
\set ON_ERROR_STOP on
\ir ../supabase/migrations/202611110003_searcher_only_dropoff.sql
insert into public.lost_reports(owner_id,title,description,expires_at) values
('11111111-1111-1111-1111-111111111111','Expired return test','Test',now()-interval '1 day') returning id as report \gset
insert into public.search_requests(report_id,requester_id,status) values
(:'report','22222222-2222-2222-2222-222222222222','approved') returning id as request \gset
select set_config('test.return_report', :'report', false);
select set_config('test.return_request', :'request', false);
set role authenticated;
set request.jwt.claim.sub='11111111-1111-1111-1111-111111111111';
do $$ begin
  begin
    perform public.confirm_report_dropoff(current_setting('test.return_report')::uuid);
    raise exception 'TEST: owner was allowed';
  exception when raise_exception then
    if sqlerrm <> 'Owners cannot notify themselves of a return' then raise; end if;
  end;
  if exists(select 1 from public.chat_messages where request_id=current_setting('test.return_request')::uuid) then raise exception 'Owner sent message'; end if;
end $$;
set request.jwt.claim.sub='22222222-2222-2222-2222-222222222222';
select public.confirm_report_dropoff(:'report');
select public.confirm_report_dropoff(:'report');
do $$ begin
  if not exists(select 1 from public.lost_reports where id=current_setting('test.return_report')::uuid and status='ready_for_pickup') then raise exception 'Approved searcher failed'; end if;
  if (select count(*) from public.chat_messages where request_id=current_setting('test.return_request')::uuid) <> 1 then raise exception 'Message missing or duplicated'; end if;
end $$;
reset role;
select 'Owner blocked; approved searcher return and retry passed' as result;
