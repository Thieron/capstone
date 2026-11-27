-- Show the name someone goes by now, not the alphabetically largest one.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-27.
--
-- Safe to re-run.
--
-- The bug
-- xp_events stores the name as it was when the points were earned, and the
-- view picked max(user_name) across them. max() on text is alphabetical, so
-- somebody who posted once before setting a display name and has been Kevin
-- ever since shows as "Unknown user", because U sorts after K. The name on
-- the board was effectively arbitrary.
--
-- Most recent is the right answer. It is the name they go by now, and it
-- follows them when they change it.

drop view if exists public.xp_leaderboard;
create view public.xp_leaderboard with (security_invoker = true) as
select
  user_id,
  (array_agg(user_name order by created_at desc))[1] as user_name,
  sum(points)::int as xp,
  count(*) filter (where kind = 'post')::int as posted,
  count(*) filter (where kind = 'recovery')::int as recovered,
  count(*) filter (where kind = 'return')::int as returned,
  count(*) filter (where kind = 'join')::int as joined,
  rank() over (order by sum(points) desc)::int as rank
from public.xp_events
group by user_id;

grant select on public.xp_leaderboard to anon, authenticated;
