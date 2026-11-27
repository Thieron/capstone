-- Let guests see the leaderboard again.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-27.
--
-- Safe to re-run.
--
-- The regression
-- Before the ledger, Ranks was computed in the client from the public
-- reports feed, which anon can already read. Moving it to xp_events granted
-- select to authenticated only, so a signed out visitor went from seeing a
-- board to seeing "No one ranked yet".
--
-- Why opening it up is the right call rather than a leak
-- The feed itself is already public to anon, so the names were never
-- private. What a guest gains is the totals, which is the entire point of
-- the ledger: the same numbers for everyone, including people deciding
-- whether the app is worth signing up for.
--
-- The one real disclosure is that XP earned on a friends-only report counts
-- toward a total a guest can see. That is a number, not content: no title,
-- location or photo is exposed, and a guest cannot tell which reports it
-- came from.

grant select on public.xp_events to anon;
drop policy if exists "Read xp events" on public.xp_events;
create policy "Read xp events" on public.xp_events
  for select to anon, authenticated using (true);

grant select on public.xp_leaderboard to anon;
