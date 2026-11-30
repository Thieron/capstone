-- An approved searcher can read the report they were approved for.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-30.
--
-- Safe to re-run.
--
-- The state this fixes
-- The restrictive select policy on lost_reports covered the owner, the
-- owner's friends, and public reports. An approved searcher who was later
-- unfriended fell outside all three and lost the report, while
-- chat_partner and my_conversations, both security definer, kept working
-- off nothing but status = 'approved'. So that person kept the chat and the
-- item's title inside it, and lost only the item page. That is not a
-- revoke, it is half a break, and it would drop them out of the new
-- "Searches you joined" list as well.
--
-- Approving a request is a deliberate, per-item grant, and a tighter one
-- than friendship. The chat already treats it as the grant. This makes the
-- read policy agree. If an owner is ever given a way to remove an approved
-- searcher, flipping that request's status withdraws this automatically.
--
-- Why a function rather than an exists() in the policy itself
-- Two reasons, and both of them bite.
--
-- First, recursion. The select policy on search_requests already consults
-- lost_reports to find out who owns the report. A policy on lost_reports
-- that queried search_requests directly would send Postgres back around
-- that loop and fail with "infinite recursion detected in policy". A
-- security definer function is not subject to row-level security, so the
-- cycle never forms. This is the same reason is_friend is written this way.
--
-- Second, ambiguity. Inside a subquery over search_requests, an unqualified
-- `id` binds to search_requests.id, not to the report row being tested, so
-- the obvious one-liner compiles and silently answers the wrong question.
-- Passing the id as an argument removes the chance.
create or replace function public.is_approved_searcher(report_id_input uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.search_requests q
    where q.report_id = report_id_input
      and q.requester_id = (select auth.uid())
      and q.status = 'approved'
  );
$$;

revoke all on function public.is_approved_searcher(uuid) from public, anon;
grant execute on function public.is_approved_searcher(uuid) to authenticated;

-- Restrictive, so Postgres ANDs it with the permissive read policies. The
-- only change is the fourth branch.
drop policy if exists "Friends-only reports for signed-in users" on public.lost_reports;
create policy "Friends-only reports for signed-in users" on public.lost_reports
  as restrictive
  for select
  to authenticated
  using (
    visibility = 'public'
    or owner_id = (select auth.uid())
    or public.is_friend(owner_id)
    or public.is_approved_searcher(id)
  );
