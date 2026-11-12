begin;
grant delete on public.lost_reports to authenticated;
create policy "Owners delete own reports" on public.lost_reports
for delete to authenticated using (owner_id = (select auth.uid()));
-- Existing foreign keys cascade to search requests, chat messages and report notifications.
commit;
