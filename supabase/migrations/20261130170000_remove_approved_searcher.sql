-- Let an owner remove someone from a search they had approved.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-30.
--
-- Safe to re-run.
--
-- The old policy gated on status = 'pending', so an approval was final and
-- a decline was final. An owner who approved the wrong person, or someone
-- who stopped helping, had no way to undo it, and the only thing that cut
-- an approved searcher off was unfriending them, which does not actually
-- revoke anything.
--
-- The using clause now asks only whether this is the owner's report. The
-- with check clause still decides which states they may move it to, and
-- 'pending' is not among them, so nobody can push a decided request back
-- into the queue.
--
-- Declined to approved is deliberately allowed. Without it, removing
-- somebody is permanent, because the unique (report_id, requester_id)
-- constraint stops them ever asking again. An owner should be able to
-- change their mind.
--
-- What removal does, for free, because these already read the status:
--   is_approved_searcher   loses them read access to a friends-only report
--   chat_partner           the chat stops resolving for them
--   my_conversations       the thread leaves their inbox
--   confirm_report_dropoff they can no longer mark the item dropped off
--
-- What it deliberately does not do is take back their XP. award_join_xp
-- only fires on the move into 'approved', so the ledger keeps the join. It
-- happened. Re-approving later cannot double award either, because
-- xp_events_once_idx makes the insert idempotent.
drop policy if exists "Owners decide pending requests" on public.search_requests;
drop policy if exists "Owners decide join requests" on public.search_requests;
create policy "Owners decide join requests" on public.search_requests
  for update to authenticated
  using (exists (
    select 1 from public.lost_reports r
    where r.id = report_id and r.owner_id = (select auth.uid())
  ))
  with check (status in ('approved', 'declined') and exists (
    select 1 from public.lost_reports r
    where r.id = report_id and r.owner_id = (select auth.uid())
  ));
