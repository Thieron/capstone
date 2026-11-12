begin;

create or replace function public.confirm_report_dropoff(report_id_input uuid)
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
  if actor = report.owner_id then raise exception 'Owners cannot notify themselves of a return'; end if;
  select id into participant_request from public.search_requests
  where report_id = report.id and requester_id = actor and status = 'approved';
  if participant_request is null then raise exception 'Only an approved searcher can confirm a drop-off'; end if;
  -- Retrying a completed confirmation never duplicates the chat notice.
  if report.status = 'ready_for_pickup' then return; end if;
  if report.status <> 'active' then raise exception 'This report is already recovered'; end if;
  update public.lost_reports set status = 'ready_for_pickup', return_location = location_name,
    dropped_off_at = now(), dropped_off_by = actor where id = report.id;
  insert into public.chat_messages(request_id, sender_id, client_id, body)
  values (participant_request, actor, 'dropoff-' || gen_random_uuid()::text,
    'I have dropped off the item at ' || location_name || '. It is ready for pickup.');
end;
$$;
revoke all on function public.confirm_report_dropoff(uuid) from public, anon;
grant execute on function public.confirm_report_dropoff(uuid) to authenticated;

commit;
