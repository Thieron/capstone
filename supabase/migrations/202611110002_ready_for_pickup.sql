begin;
alter table public.lost_reports drop constraint lost_reports_status_check;
alter table public.lost_reports add constraint lost_reports_status_check
  check (status in ('active', 'ready_for_pickup', 'resolved'));
alter table public.lost_reports
  add column return_location text,
  add column dropped_off_at timestamptz,
  add column dropped_off_by uuid references auth.users(id) on delete set null;
alter table public.lost_reports add constraint ready_report_has_location
  check (status <> 'ready_for_pickup' or (return_location is not null and dropped_off_at is not null));

-- One transaction: the status change and chat notice either both succeed or neither does.
create function public.confirm_report_dropoff(report_id_input uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  report public.lost_reports;
  participant_request uuid;
  actor uuid := auth.uid();
  location_name constant text := 'Newcomb Hall First-Floor Information Desk';
begin
  if actor is null then raise exception 'Sign in to confirm a drop-off'; end if;
  select * into report from public.lost_reports where id = report_id_input for update;
  if not found then raise exception 'Report not found'; end if;
  if actor <> report.owner_id then
    select id into participant_request from public.search_requests
    where report_id = report.id and requester_id = actor and status = 'approved';
    if participant_request is null then raise exception 'Only the owner or an approved searcher can confirm a drop-off'; end if;
  end if;
  -- Retrying a completed confirmation never duplicates the chat notice.
  if report.status = 'ready_for_pickup' then return; end if;
  if report.status <> 'active' then raise exception 'This report is already recovered'; end if;
  update public.lost_reports set status = 'ready_for_pickup', return_location = location_name,
    dropped_off_at = now(), dropped_off_by = actor where id = report.id;
  if participant_request is not null then
    insert into public.chat_messages(request_id, sender_id, client_id, body)
    values (participant_request, actor, 'dropoff-' || gen_random_uuid()::text,
      'I have dropped off the item at ' || location_name || '. It is ready for pickup.');
  else
    -- Owner drop-off: inform each approved searcher that searching can stop.
    insert into public.chat_messages(request_id, sender_id, client_id, body)
    select id, actor, 'dropoff-' || gen_random_uuid()::text,
      'The item has been dropped off at ' || location_name || '. It is ready for pickup.'
    from public.search_requests where report_id = report.id and status = 'approved';
  end if;
end;
$$;
revoke all on function public.confirm_report_dropoff(uuid) from public, anon;
grant execute on function public.confirm_report_dropoff(uuid) to authenticated;

create function public.reopen_report_search(report_id_input uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.lost_reports set status = 'active', return_location = null,
    dropped_off_at = null, dropped_off_by = null, expires_at = now() + interval '24 hours'
  where id = report_id_input and owner_id = auth.uid() and status = 'ready_for_pickup';
  if not found then raise exception 'Only the owner can reopen a report ready for pickup'; end if;
end;
$$;
revoke all on function public.reopen_report_search(uuid) from public, anon;
grant execute on function public.reopen_report_search(uuid) to authenticated;
commit;
