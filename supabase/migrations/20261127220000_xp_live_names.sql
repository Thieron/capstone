-- Read the name live instead of using the one frozen into the ledger.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-27.
--
-- Safe to re-run.
--
-- The bug
-- xp_events stores user_name as it was when the points were earned. Changing
-- your display name creates no new XP event, so every stored name stays
-- stale and the board shows the old one to everybody else. Picking the most
-- recent stored name, which is what the previous migration did, only helped
-- if the person had earned XP since the rename.
--
-- The fix
-- Join to auth.users and resolve the name at read time. The stored
-- user_name stays as a historical record of who earned what and when, but
-- nothing displays it any more.
--
-- This drops security_invoker, because auth.users is not readable by anon or
-- authenticated and the view has to read it. The view runs as its owner
-- instead. That is safe here for the same reason the board is public at all:
-- it exposes a display name and an aggregate score, both of which the feed
-- already reveals, and nothing row-level about the events themselves.

drop view if exists public.xp_leaderboard;
create view public.xp_leaderboard as
select
  e.user_id,
  -- Same helper the friends list uses, so one person has one name
  -- everywhere: full_name, then name, then the part before the @.
  coalesce(
    public.friend_display_name(u.raw_user_meta_data, u.email),
    'PinIt user'
  ) as user_name,
  sum(e.points)::int as xp,
  count(*) filter (where e.kind = 'post')::int as posted,
  count(*) filter (where e.kind = 'recovery')::int as recovered,
  count(*) filter (where e.kind = 'return')::int as returned,
  count(*) filter (where e.kind = 'join')::int as joined,
  rank() over (order by sum(e.points) desc)::int as rank
from public.xp_events e
left join auth.users u on u.id = e.user_id
group by e.user_id, u.raw_user_meta_data, u.email;

grant select on public.xp_leaderboard to anon, authenticated;

-- A view that is not security_invoker reads TABLES as its owner, but EXECUTE
-- on a function is always checked against the calling role. The friends
-- migration revoked this one from anon and authenticated, so without this
-- grant the view fails with "permission denied for function
-- friend_display_name" even though it can now read auth.users.
--
-- Safe to grant. The function is immutable, takes the metadata and email as
-- arguments and reads no tables, so calling it reveals nothing the caller did
-- not already have.
grant execute on function public.friend_display_name(jsonb, text) to anon, authenticated;
