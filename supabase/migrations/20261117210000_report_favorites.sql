-- PinIt favorites: the reports a person saved with the heart.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-17.
--
-- Apply with `supabase db push`, or paste the whole file into the Supabase
-- SQL editor and run it once. Safe to re-run, and additive only: it creates
-- one new table and touches nothing that already exists.
--
-- Design notes
-- * A row is the fact that a person saved a report. There is nothing to
--   change about one, so there is no update policy and no update grant. You
--   save or you unsave, which is an insert or a delete.
-- * The primary key is the pair, so saving twice is impossible rather than
--   merely discouraged, and "is this saved" is a primary-key lookup.
-- * Both foreign keys cascade. Delete the account and its saves go; delete
--   the report and it disappears from everyone's list, which is what you
--   want for a report whose owner took it down.
-- * No security-definer functions here. Unlike friends, nothing about a
--   favorite involves another person's data, so plain row-level security on
--   a table the client writes to directly is the whole of it.

create table if not exists public.report_favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  report_id uuid not null references public.lost_reports (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, report_id)
);

-- The primary key already indexes (user_id, report_id), which covers "my
-- saves". This covers the other direction, for counting how many people
-- saved a given report.
create index if not exists report_favorites_report_id_idx
  on public.report_favorites (report_id);

alter table public.report_favorites enable row level security;

drop policy if exists "Read own favorites" on public.report_favorites;
create policy "Read own favorites" on public.report_favorites
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Save own favorites" on public.report_favorites;
create policy "Save own favorites" on public.report_favorites
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "Remove own favorites" on public.report_favorites;
create policy "Remove own favorites" on public.report_favorites
  for delete to authenticated using (user_id = (select auth.uid()));

-- Start from nothing, then hand back only what the policies above are meant
-- to allow. created_at is deliberately not insertable, so a client cannot
-- backdate a save.
revoke all on public.report_favorites from anon, authenticated;
grant select on public.report_favorites to authenticated;
grant insert (user_id, report_id) on public.report_favorites to authenticated;
grant delete on public.report_favorites to authenticated;
