-- Source / AI Citation
-- Widens the report pin check so it matches the map's UVA_BOUNDS
-- AI Use: Generated with Claude on 2026-11-02
-- Prompt: new row for relation "lost_reports" violates check constraint "lost_reports_coords_on_grounds" when attempting to make a report
begin;

alter table public.lost_reports drop constraint if exists lost_reports_coords_on_grounds;

-- Matches UVA_BOUNDS in lib/campus.ts exactly; keep the two in sync.
alter table public.lost_reports
  add constraint lost_reports_coords_on_grounds check (
    (latitude is null and longitude is null)
    or (latitude between 38.0090 and 38.0710 and longitude between -78.5240 and -78.4460)
  );

commit;
