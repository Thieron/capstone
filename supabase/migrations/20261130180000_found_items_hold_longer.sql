-- A found item is not on a 24 hour clock.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-30.
--
-- Safe to re-run.
--
-- lost_reports.expires_at defaults to now() + 24 hours, which is right for a
-- search and wrong for an item somebody is holding. The found trigger set
-- the status and the drop-off fields and left the date alone, so every found
-- report claimed to die the next day.
--
-- Nothing acted on it. stateOf returns 'ready_for_pickup' before it reads
-- the date, every countdown in the UI is gated on the active or urgent
-- state, the claim policy drops the expiry test for found items, zone alerts
-- run off active reports only, and expiry reminders skip anything that is
-- not kind = 'lost'. So this was a dormant value rather than a live bug.
--
-- Thirty days is the window the finder is holding it for, after which the
-- honest next step is handing it to the Newcomb desk, which the app already
-- models in confirm_report_dropoff. The alternative was making the column
-- nullable, which is the truer model and touches eighteen places in the
-- client including the zone alerts and the reminder scheduler. That is not a
-- change to make days before a demo to fix something nobody can see.

create or replace function public.set_found_report_defaults()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind <> 'found' then
    return new;
  end if;

  if new.return_location is null or btrim(new.return_location) = '' then
    raise exception 'A found item needs to say where it is now'
      using errcode = '23514';
  end if;

  -- The poster is the person holding it. Taking this from auth.uid() rather
  -- than from the client is what stops anyone crediting a drop-off to
  -- somebody else.
  new.status := 'ready_for_pickup';
  new.dropped_off_by := auth.uid();
  new.dropped_off_at := now();
  -- The table's default is 24 hours, which is the right clock for a search
  -- and the wrong one for an item sitting in somebody's bag. Nothing reads
  -- this date for a found report, so the old value was dormant rather than
  -- harmful, but it told anyone reading the table that the item died
  -- tomorrow.
  new.expires_at := now() + interval '30 days';
  return new;
end;
$$;

-- Existing found reports, which were all written with the 24 hour default.
-- Only expires_at is touched. Every trigger on this table is either before
-- insert or scoped to "update of status" or "update of search_radius_m", so
-- nothing fires.
update public.lost_reports
set expires_at = created_at + interval '30 days'
where kind = 'found'
  and status <> 'resolved'
  and expires_at < created_at + interval '30 days';
