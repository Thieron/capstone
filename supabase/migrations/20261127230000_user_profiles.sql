-- One answer to "who is this person", for every screen that asks.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-27.
--
-- Safe to re-run.
--
-- The bug this fixes
-- A photo uploaded from the profile screen was written to
-- raw_user_meta_data.avatar_url. That key belongs to the identity provider.
-- Google rewrites avatar_url and picture from its own claims on every single
-- sign-in, so the uploaded photo survived until the next login and then
-- silently reverted to the Google default. Writing it under our own key puts
-- it somewhere no provider will touch.
--
-- The duplication this fixes
-- Four places were each working out a person's photo and name for themselves:
-- chat_partner, my_conversations, the leaderboard, and the profile screen.
-- They had already drifted. Everything now reads one view.

-- Our key first, then whatever the provider supplied, so a Google user still
-- gets their Google photo until they choose one of their own.
create or replace function public.profile_avatar_url(meta jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(btrim(coalesce(
    meta ->> 'pinit_avatar_url',
    meta ->> 'avatar_url',
    meta ->> 'picture'
  )), '');
$$;

grant execute on function public.profile_avatar_url(jsonb) to anon, authenticated;

-- The public face of an account: what to call someone and what to show for
-- them. Not security_invoker, because auth.users is not readable by anon or
-- authenticated. It exposes a name and a photo URL, both of which already
-- appear beside every report in the feed, and nothing else.
create or replace view public.user_profiles as
select
  u.id,
  coalesce(
    public.friend_display_name(u.raw_user_meta_data, u.email),
    'PinIt user'
  ) as display_name,
  public.profile_avatar_url(u.raw_user_meta_data) as avatar_url
from auth.users u;

grant select on public.user_profiles to anon, authenticated;

-- Rebuilt on the view above rather than resolving the name itself, and now
-- carrying the photo so the board and the profile it opens agree.
drop view if exists public.xp_leaderboard;
create view public.xp_leaderboard as
select
  e.user_id,
  p.display_name as user_name,
  p.avatar_url,
  sum(e.points)::int as xp,
  count(*) filter (where e.kind = 'post')::int as posted,
  count(*) filter (where e.kind = 'recovery')::int as recovered,
  count(*) filter (where e.kind = 'return')::int as returned,
  count(*) filter (where e.kind = 'join')::int as joined,
  rank() over (order by sum(e.points) desc)::int as rank
from public.xp_events e
left join public.user_profiles p on p.id = e.user_id
group by e.user_id, p.display_name, p.avatar_url;

grant select on public.xp_leaderboard to anon, authenticated;

-- The two chat functions, unchanged except that the photo now comes from the
-- helper. Their bodies are otherwise exactly as they were.

create or replace function public.chat_partner(search_request_id uuid)
returns table (name text, avatar_url text, report_id uuid, report_title text)
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(u.raw_user_meta_data->>'name'), ''),
    nullif(trim(u.raw_user_meta_data->>'username'), ''), 'Unknown user'),
    public.profile_avatar_url(u.raw_user_meta_data), r.id, r.title
  from public.search_requests q join public.lost_reports r on r.id = q.report_id
  join auth.users u on u.id = case when auth.uid() = r.owner_id then q.requester_id else r.owner_id end
  where q.id = search_request_id and q.status = 'approved'
  and (auth.uid() = r.owner_id or auth.uid() = q.requester_id);
$$;

create or replace function public.my_conversations()
returns table (
  request_id uuid,
  report_id uuid,
  report_title text,
  report_status text,
  report_expires_at timestamptz,
  is_owner boolean,
  partner_id uuid,
  partner_name text,
  partner_avatar text,
  last_body text,
  last_sender_id uuid,
  last_at timestamptz,
  unread_count integer,
  search_count integer
)
language sql stable security definer set search_path = '' as $$
  with mine as (
    -- Every approved search you're in, and who the other person is.
    select q.id as request_id, q.created_at as joined_at,
      r.id as report_id, r.title, r.status, r.expires_at,
      r.owner_id = (select auth.uid()) as is_owner,
      case when r.owner_id = (select auth.uid()) then q.requester_id else r.owner_id end as partner_id
    from public.search_requests q
    join public.lost_reports r on r.id = q.report_id
    where q.status = 'approved'
      and (select auth.uid()) in (q.requester_id, r.owner_id)
  ),
  active as (
    -- When each of those searches last had activity (a message, or the join).
    select m.*, greatest(m.joined_at, coalesce(
      (select max(c.created_at) from public.chat_messages c where c.request_id = m.request_id),
      m.joined_at)) as active_at
    from mine m
  ),
  pick as (
    -- Per person, the most recently active search: the thread opens on it,
    -- and the inbox shows its item.
    select distinct on (a.partner_id) a.*
    from active a
    order by a.partner_id, a.active_at desc, a.request_id
  )
  select
    p.request_id,
    p.report_id,
    p.title,
    p.status,
    p.expires_at,
    p.is_owner,
    p.partner_id,
    -- Same name rule as chat_partner(), so both screens show the same name.
    coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(u.raw_user_meta_data->>'name'), ''),
      nullif(trim(u.raw_user_meta_data->>'username'), ''), 'Unknown user'),
    public.profile_avatar_url(u.raw_user_meta_data),
    last.body,
    last.sender_id,
    coalesce(last.created_at, p.active_at),
    (select count(*)::integer from public.notifications n
      where n.user_id = (select auth.uid()) and n.type = 'chat_message'
        and n.read_at is null and n.actor_id = p.partner_id),
    (select count(*)::integer from mine m where m.partner_id = p.partner_id)
  from pick p
  join auth.users u on u.id = p.partner_id
  -- The newest message across every search you share with them.
  left join lateral (
    select c.body, c.sender_id, c.created_at from public.chat_messages c
    where c.request_id in (select m.request_id from mine m where m.partner_id = p.partner_id)
    order by c.created_at desc, c.id desc limit 1
  ) last on true
  order by coalesce(last.created_at, p.active_at) desc;
$$;
