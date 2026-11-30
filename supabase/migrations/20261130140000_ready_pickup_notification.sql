-- Tell the owner their item was found.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-30.
--
-- Safe to re-run.
--
-- Issue #33 takes reports that are ready for pickup out of the Items feed,
-- which is right, since a lost report that has been handed in is the owner's
-- business and nobody else's. But the feed was the only place the owner
-- learned about it. The drop-off already posted a chat message, and the chat
-- trigger turned that into a notification titled "New message from <name>",
-- which does not read like news that your property has been recovered.
--
-- This adds a notification of its own. The notifications screen already
-- opens anything carrying a report_id at that item, so no client change is
-- needed for it to be tappable.
--
-- The function is otherwise exactly as it was.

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
  -- A notification of its own, not only the chat message the line above
  -- triggers. A report that is ready for pickup no longer appears in the
  -- feed, so "New message from Kevin" would be the owner's only signal that
  -- their item had been found, and it reads like any other message.
  --
  -- The early return above means a retried confirmation never gets here, so
  -- this cannot be sent twice.
  insert into public.notifications (user_id, actor_id, type, title, body, report_id)
  values (report.owner_id, actor, 'report_ready',
    left('Your ' || report.title || ' has been found', 200),
    left('Dropped off at ' || location_name || '. Ready for pickup.', 1000),
    report.id);
end;
$$;
