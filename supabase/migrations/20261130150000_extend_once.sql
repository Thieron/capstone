-- A search can be extended once. Issue #27.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-30.
--
-- Safe to re-run.
--
-- Why a column and not a calculation
-- Nothing recorded that a report had been extended. It could not be derived
-- from the dates either, because reopen_report_search sets expires_at to
-- now() + 24 hours as well, so a reopened report would look extended.
--
-- Why an RPC and not a hidden button
-- The client held "grant update (expires_at)" and moved the date itself. A
-- button that is merely hidden is a suggestion, not a rule, so the check
-- lives here next to the data and the direct grant is withdrawn. This also
-- matches confirm_report_dropoff and reopen_report_search, which are already
-- the only ways to reach their part of the lifecycle.
alter table public.lost_reports add column if not exists extended_at timestamptz;

create or replace function public.extend_report_search(report_id_input uuid)
returns public.lost_reports
language plpgsql
security definer
set search_path = ''
as $$
declare
  report public.lost_reports;
  actor uuid := auth.uid();
begin
  if actor is null then raise exception 'Sign in to extend your search'; end if;
  select * into report from public.lost_reports where id = report_id_input for update;
  if not found then raise exception 'Report not found'; end if;
  if report.owner_id <> actor then raise exception 'Only the owner can extend this search'; end if;
  if report.status <> 'active' then raise exception 'Only an active search can be extended'; end if;
  if report.extended_at is not null then raise exception 'This search has already been extended'; end if;

  -- From now when it has already lapsed, so extending a search that ran out
  -- an hour ago gives a full day rather than twenty-three hours.
  update public.lost_reports
  set expires_at = greatest(expires_at, now()) + interval '24 hours',
      extended_at = now()
  where id = report.id
  returning * into report;
  return report;
end;
$$;

revoke all on function public.extend_report_search(uuid) from public, anon;
grant execute on function public.extend_report_search(uuid) to authenticated;

-- Nothing else wrote this column. extendReport was the only caller, and it
-- goes through the function above now.
revoke update (expires_at) on public.lost_reports from authenticated;

-- Reopening starts a fresh 24 hours after an item was handed in and the
-- owner decided it was the wrong item. That is a new search, so it earns a
-- new extension. Otherwise a single reopen would leave someone with a day
-- and no way to add to it.
create or replace function public.reopen_report_search(report_id_input uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.lost_reports set status = 'active', return_location = null,
    dropped_off_at = null, dropped_off_by = null, extended_at = null,
    expires_at = now() + interval '24 hours'
  where id = report_id_input and owner_id = auth.uid() and status = 'ready_for_pickup';
  if not found then raise exception 'Only the owner can reopen a report ready for pickup'; end if;
end;
$$;
