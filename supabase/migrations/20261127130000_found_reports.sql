-- PinIt found items: a report posted by the person holding the item, rather
-- than by the person missing it.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-27.
--
-- Apply with `supabase db push`, or paste the whole file into the Supabase
-- SQL editor and run it once. Safe to re-run, and additive only.
--
-- Design notes
-- * A found item is not a search. Nobody has to go looking, because it is
--   already in someone's hand. It is the state this app already calls
--   'ready_for_pickup', reached by a new door rather than a new lifecycle.
--   That is why there is no new status, no new table and no second feed.
-- * The client supplies `kind` and `return_location` and nothing else new.
--   status, dropped_off_by and dropped_off_at are set by the trigger below,
--   so a client cannot post a report straight into 'resolved', and cannot
--   claim someone else dropped the item off.
-- * Everything downstream already behaves. stateOf() returns
--   'ready_for_pickup' before it looks at expires_at, so found items do not
--   expire. Proximity alerts run off status = 'active', so a found item
--   never pings people with "someone near you lost something".

alter table public.lost_reports
  add column if not exists kind text not null default 'lost';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'lost_reports_kind_check'
  ) then
    alter table public.lost_reports
      add constraint lost_reports_kind_check check (kind in ('lost', 'found'));
  end if;
end;
$$;

-- Browsing the feed by kind, which is the one query this column adds.
create index if not exists lost_reports_kind_idx on public.lost_reports (kind);

-- Derives the columns a found report needs, so the ready_report_has_location
-- constraint can never be tripped by the client and status stays out of the
-- client's hands entirely.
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
  return new;
end;
$$;

revoke all on function public.set_found_report_defaults() from public, anon, authenticated;

drop trigger if exists lost_reports_found_defaults on public.lost_reports;
create trigger lost_reports_found_defaults
  before insert on public.lost_reports
  for each row execute function public.set_found_report_defaults();

-- The only two columns the client gains. status is deliberately not here.
grant insert (kind, return_location) on public.lost_reports to authenticated;
