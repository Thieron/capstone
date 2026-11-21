-- PinIt: new reports get a 50-200 m search radius (it was 50-500 m).
-- Existing reports keep the radius they were saved with, and the default
-- stays 150 m. Keep 50-200 in sync with SEARCH_RADIUS in lib/searchRadius.ts.
--
-- AI Citation
-- AI Use: Claude & Gemini 
--
-- Why a trigger instead of tightening lost_reports_search_radius_check:
-- Postgres re-checks a CHECK constraint whenever a row is updated, so an old
-- report saved above 200 m would fail when it's marked ready for pickup or
-- recovered. This trigger only checks when a report is created or its radius
-- is changed. The existing 50-500 check is left as it is.

alter table public.lost_reports
  add column if not exists search_radius_m integer not null default 150;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'lost_reports_search_radius_check'
  ) then
    alter table public.lost_reports
      add constraint lost_reports_search_radius_check
      check (search_radius_m between 50 and 500);
  end if;
end $$;

create or replace function public.lost_reports_limit_new_radius()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Updates that don't change the radius (status, return location, ...) pass.
  if tg_op = 'UPDATE' and new.search_radius_m is not distinct from old.search_radius_m then
    return new;
  end if;

  if new.search_radius_m not between 50 and 200 then
    raise exception 'Search radius must be between 50 and 200 m.'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

drop trigger if exists lost_reports_limit_new_radius on public.lost_reports;

create trigger lost_reports_limit_new_radius
  before insert or update of search_radius_m on public.lost_reports
  for each row execute function public.lost_reports_limit_new_radius();