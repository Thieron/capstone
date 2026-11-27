-- Let a found report accept requests.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-27.
--
-- Apply with `supabase db push`, or paste into the Supabase SQL editor.
-- Safe to re-run.
--
-- Why this is needed
-- A request against a report is how someone says "let me in on this". For a
-- lost report that means "let me help you search". For a found report it
-- means "I think that is mine". Same row, same approval, same chat.
--
-- But the insert policy only accepted requests against a report that was
-- 'active' and unexpired, and a found report is born 'ready_for_pickup'. So
-- every claim would have been refused by row-level security. This widens the
-- policy to cover exactly the found case and nothing else.
--
-- The expiry check is deliberately dropped for found items only. A found
-- item does not expire, because nobody is out searching against a clock.

drop policy if exists "Non owners request to join" on public.search_requests;
create policy "Non owners request to join" on public.search_requests
  for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and exists (
      select 1 from public.lost_reports r
      where r.id = report_id
        and r.owner_id <> (select auth.uid())
        and (
          -- Helping with a search that is still running.
          (r.kind = 'lost' and r.status = 'active' and r.expires_at > now())
          -- Or claiming an item somebody is holding.
          or (r.kind = 'found' and r.status = 'ready_for_pickup')
        )
        and (
          search_requests.status = 'pending'
          or (search_requests.status = 'approved' and not r.requires_approval)
        )
    )
  );
