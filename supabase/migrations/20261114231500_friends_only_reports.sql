-- PinIt friends-only searches: a report can be visible to everyone (default)
-- or only to the owner's friends. Needs 20261114230000_friends.sql first.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-14.
--
-- How it's enforced: the policies below are RESTRICTIVE, which Postgres ANDs
-- with the table's existing (permissive) read policies. They narrow what those
-- policies already allow without replacing them, so the existing ones keep
-- working unchanged. Realtime subscriptions respect them too.

alter table public.lost_reports
  add column if not exists visibility text not null default 'public';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'lost_reports_visibility_check'
      and conrelid = 'public.lost_reports'::regclass
  ) then
    alter table public.lost_reports
      add constraint lost_reports_visibility_check
      check (visibility in ('public', 'friends'));
  end if;
end;
$$;

-- Signed-in users: public reports, their own, and their friends' friends-only ones.
drop policy if exists "Friends-only reports for signed-in users" on public.lost_reports;
create policy "Friends-only reports for signed-in users" on public.lost_reports
  as restrictive
  for select
  to authenticated
  using (
    visibility = 'public'
    or owner_id = (select auth.uid())
    or public.is_friend(owner_id)
  );

-- Guests (not signed in): public reports only.
drop policy if exists "Friends-only reports hidden from guests" on public.lost_reports;
create policy "Friends-only reports hidden from guests" on public.lost_reports
  as restrictive
  for select
  to anon
  using (visibility = 'public');