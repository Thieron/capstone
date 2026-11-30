-- Two narrowings of what the public profile view gives away.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-30.
--
-- Safe to re-run.
--
-- 1. A display name no longer falls back to the email address.
--
-- public.user_profiles is readable by anon by design, because a name and a
-- photo already appear beside every report in the feed. The email fallback
-- meant a user who never set a display name was published under the part of
-- their address before the @, which at UVA is their computing ID. That is an
-- identifier they never chose to show.
--
-- The email parameter stays in the signature even though nothing reads it.
-- Removing it would mean dropping the function, and two views and five
-- functions depend on it, so the drop would cascade through all of them to
-- save one unused argument.
create or replace function public.friend_display_name(meta jsonb, email text)
returns text
language sql
immutable
set search_path = ''
as $$
  select left(coalesce(
    nullif(btrim(meta ->> 'full_name'), ''),
    nullif(btrim(meta ->> 'name'), ''),
    nullif(btrim(meta ->> 'username'), ''),
    'PinIt user'
  ), 60);
$$;

-- 2. The view lists only people who are already visible in public content.
--
-- It was select ... from auth.users with no condition, so it published every
-- account that had ever signed up, including people who have never posted
-- and never earned a point. Anyone holding the publishable key, which ships
-- in the app bundle and is public by design, could read the whole list.
--
-- A report owner is already named on their report in the feed, and anyone
-- with an XP event is already named on the leaderboard. Restricting to those
-- two means the view gives away nothing that was not on screen already.
--
-- Someone with only a pending search request is deliberately not included.
-- They have joined nothing public yet, and the screen that shows them to a
-- report owner falls back to search_requests.requester_name, which was
-- written when they asked.
create or replace view public.user_profiles as
select
  u.id,
  public.friend_display_name(u.raw_user_meta_data, u.email) as display_name,
  public.profile_avatar_url(u.raw_user_meta_data) as avatar_url
from auth.users u
where exists (select 1 from public.lost_reports r where r.owner_id = u.id)
   or exists (select 1 from public.xp_events e where e.user_id = u.id);

grant select on public.user_profiles to anon, authenticated;

-- Three stored copies of a name exist, and any of them could be holding a
-- computing ID written under the old rule. Changing the function alone would
-- leave those in place.
--
-- Safe to run. Every trigger on lost_reports and search_requests is either
-- before insert only or scoped to "update of status", and none of these
-- statements touches status, so nothing awards XP, stamps a resolution or
-- sends a notification. friend_codes has no update trigger at all.
update public.lost_reports as r
set owner_name = public.friend_display_name(u.raw_user_meta_data, u.email)
from auth.users as u
where u.id = r.owner_id
  and r.owner_name is distinct from public.friend_display_name(u.raw_user_meta_data, u.email);

update public.search_requests as q
set requester_name = public.friend_display_name(u.raw_user_meta_data, u.email)
from auth.users as u
where u.id = q.requester_id
  and q.requester_name is distinct from public.friend_display_name(u.raw_user_meta_data, u.email);

update public.friend_codes as c
set display_name = public.friend_display_name(u.raw_user_meta_data, u.email)
from auth.users as u
where u.id = c.user_id
  and c.display_name is distinct from public.friend_display_name(u.raw_user_meta_data, u.email);
