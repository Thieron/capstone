-- Map pins for lost reports. Nullable so existing reports (no coordinates yet) still work.
alter table public.lost_reports
  add column if not exists latitude double precision,
  add column if not exists longitude double precision;

-- lost_reports uses column-level insert grants, so new columns must be granted explicitly.
grant insert (latitude, longitude) on public.lost_reports to authenticated;

-- Keep pins on UVA Central Grounds (matches UVA_BOUNDS in lib/campus.ts, with a little slack).
alter table public.lost_reports
  add constraint lost_reports_coords_on_grounds check (
    (latitude is null and longitude is null)
    or (latitude between 38.025 and 38.044 and longitude between -78.518 and -78.494)
  );