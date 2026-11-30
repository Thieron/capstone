-- One rule for a person's name, everywhere.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-30.
--
-- Safe to re-run.
--
-- The problem
-- Five functions each worked out a display name for themselves. They agreed
-- on the first two keys and then diverged, falling back to 'Unknown user',
-- 'Someone', or in friend_display_name the part of the email before the @.
-- So one person could be "Unknown user" in chat, "Someone" in a
-- notification and "mvu" on the leaderboard at the same moment. That is not
-- a staleness bug, every one of those reads live metadata. It is five
-- answers to one question.
--
-- The fix
-- friend_display_name is the single rule. It already backed the friends
-- list, the leaderboard and user_profiles, so pointing the rest at it gives
-- one person one name in every surface of the app.

-- username joins the chain so nobody loses a name they had under the old
-- rule. The order is otherwise unchanged, and the function stays immutable,
-- which is what lets the views keep grouping by it.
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
    nullif(split_part(coalesce(email, ''), '@', 1), ''),
    'PinIt user'
  ), 60);
$$;

-- The five callers, unchanged except for the name expression and a single
-- fallback word. Their bodies are otherwise exactly as they were.

create or replace function public.chat_partner(search_request_id uuid)
returns table (name text, avatar_url text, report_id uuid, report_title text)
language sql stable security definer set search_path = '' as $$
  select public.friend_display_name(u.raw_user_meta_data, u.email),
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
    public.friend_display_name(u.raw_user_meta_data, u.email),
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

create or replace function public.notify_chat_message()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  recipient uuid;
  report uuid;
  sender_name text;
begin
  select case when new.sender_id = r.owner_id then q.requester_id else r.owner_id end, r.id
    into recipient, report
    from public.search_requests q join public.lost_reports r on r.id = q.report_id
    where q.id = new.request_id;
  if recipient is null or recipient = new.sender_id then return new; end if;

  select public.friend_display_name(u.raw_user_meta_data, u.email)
    into sender_name from auth.users u where u.id = new.sender_id;

  insert into public.notifications (user_id, actor_id, type, title, body, report_id)
  values (recipient, new.sender_id, 'chat_message',
          left('New message from ' || coalesce(sender_name, 'PinIt user'), 200),
          left(new.body, 200), report);
  return new;
end $$;

create or replace function public.set_report_owner_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select public.friend_display_name(owner.raw_user_meta_data, owner.email) into new.owner_name
  from auth.users as owner where owner.id = new.owner_id;
  new.owner_name := coalesce(new.owner_name, 'PinIt user');
  return new;
end;
$$;

create or replace function public.set_search_request_name() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select public.friend_display_name(u.raw_user_meta_data, u.email)
  into new.requester_name from auth.users u where u.id = new.requester_id;
  new.requester_name := coalesce(new.requester_name, 'PinIt user');
  return new;
end;
$$;

-- Bring the stored snapshots in line with the one rule.
--
-- These columns are only a fallback now, because the app overlays the live
-- name from user_profiles before anything is drawn. But leaving three
-- different words for "we do not know who this is" sitting in the tables is
-- the same inconsistency one layer down, and anyone reading the database
-- directly would meet it.
--
-- Safe to run. Every trigger on these two tables is either before insert
-- only, or scoped to "update of status", and neither statement touches
-- status. Nothing here awards XP, stamps a resolution or sends a
-- notification.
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
