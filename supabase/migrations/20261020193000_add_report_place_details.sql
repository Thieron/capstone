-- Optional indoor details for a lost report: which building, floor, and room.
-- Text (not numbers) so values like "B1", "Ground", or "A120" work.
alter table public.lost_reports
  add column if not exists building text,
  add column if not exists floor text,
  add column if not exists room text;

alter table public.lost_reports
  add constraint lost_reports_building_len check (building is null or length(trim(building)) between 1 and 100),
  add constraint lost_reports_floor_len check (floor is null or length(trim(floor)) between 1 and 20),
  add constraint lost_reports_room_len check (room is null or length(trim(room)) between 1 and 20);

-- lost_reports uses column-level insert grants, so new columns must be granted explicitly.
grant insert (building, floor, room) on public.lost_reports to authenticated;
