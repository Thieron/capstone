-- Record when a report was resolved, and backdate the XP events that were
-- backfilled with today's date.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-27.
--
-- Apply with `supabase db push`, or paste into the Supabase SQL editor.
-- Safe to re-run.
--
-- The bug this fixes
-- The backfill in 20261127180000 did not set created_at, so every historical
-- XP event defaulted to now(). A report posted in October was dated as
-- earned today, which made the "This week" board identical to "All time".
--
-- The gap underneath it
-- Backdating a recovery was impossible, because nothing anywhere recorded
-- when an owner marked their item recovered. status moved to 'resolved' and
-- the moment was lost. So this adds resolved_at first, and from now on that
-- question has an answer.

alter table public.lost_reports
  add column if not exists resolved_at timestamptz;

-- Set by the database, not the client, for the same reason the found-item
-- columns are: a timestamp the app can write is a timestamp the app can get
-- wrong. Clearing it on reopen matters, since a reopened report is no longer
-- resolved and must not keep claiming it was.
create or replace function public.stamp_resolved_at()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'resolved' and old.status is distinct from 'resolved' then
    new.resolved_at := now();
  elsif new.status <> 'resolved' and old.status = 'resolved' then
    new.resolved_at := null;
  end if;
  return new;
end;
$$;
revoke all on function public.stamp_resolved_at() from public, anon, authenticated;

drop trigger if exists stamp_resolved_at on public.lost_reports;
create trigger stamp_resolved_at before update of status on public.lost_reports
for each row execute function public.stamp_resolved_at();

-- The best guess for rows already resolved. dropped_off_at is exact where a
-- handover happened; otherwise created_at is a floor, the earliest the
-- recovery could have been, not when it was.
update public.lost_reports
set resolved_at = coalesce(dropped_off_at, created_at)
where status = 'resolved' and resolved_at is null;

-- ------------------------------------------------- backdate the XP events
-- Each update only touches rows still carrying a later timestamp, so an
-- award genuinely earned since the ledger shipped keeps its own date, and
-- running this twice changes nothing.

-- Exact: the report's own creation.
update public.xp_events e
set created_at = r.created_at
from public.lost_reports r
where e.report_id = r.id and e.kind = 'post'
  and e.created_at > r.created_at;

-- Exact from here on, approximated for rows resolved before resolved_at
-- existed.
update public.xp_events e
set created_at = coalesce(r.resolved_at, r.dropped_off_at, r.created_at)
from public.lost_reports r
where e.report_id = r.id and e.kind in ('recovery', 'return')
  and e.created_at > coalesce(r.resolved_at, r.dropped_off_at, r.created_at);

-- Close enough: approval follows the request, and the approval moment itself
-- was never recorded either.
update public.xp_events e
set created_at = q.created_at
from public.search_requests q
where e.report_id = q.report_id and e.user_id = q.requester_id
  and e.kind = 'join'
  and e.created_at > q.created_at;
