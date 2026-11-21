-- PinIt Messages page: every conversation in one place, and reading a chat
-- clears its notifications.
--
-- my_conversations(): one row per approved search_request you're part of (as
--   owner or helper), newest activity first, with the other person's name, the
--   item, the last message and how many of their messages you haven't read.
--   Finished searches (expired, ready for pickup, recovered) stay listed so you
--   can still reach someone afterwards.
-- mark_chat_read(request): marks the chat_message notifications from that
--   conversation as read and returns their ids. The app calls it whenever a
--   chat is open on screen.
--
-- "Unread" is the chat_message notifications the notify_chat_message trigger
-- (20261101000000) already creates, so the Messages page, the drawer badge and
-- the notification list always agree.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-21.

begin;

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
  unread_count integer
)
language sql stable security definer set search_path = '' as $$
  select
    q.id,
    r.id,
    r.title,
    r.status,
    r.expires_at,
    r.owner_id = (select auth.uid()),
    p.id,
    -- Same name rule as chat_partner(), so both screens show the same name.
    coalesce(nullif(trim(p.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(p.raw_user_meta_data->>'name'), ''),
      nullif(trim(p.raw_user_meta_data->>'username'), ''), 'Unknown user'),
    coalesce(p.raw_user_meta_data->>'avatar_url', p.raw_user_meta_data->>'picture'),
    m.body,
    m.sender_id,
    coalesce(m.created_at, q.created_at),
    (select count(*)::integer from public.notifications n
      where n.user_id = (select auth.uid()) and n.type = 'chat_message' and n.read_at is null
        and n.report_id = r.id and n.actor_id = p.id)
  from public.search_requests q
  join public.lost_reports r on r.id = q.report_id
  join auth.users p on p.id = case when r.owner_id = (select auth.uid()) then q.requester_id else r.owner_id end
  left join lateral (
    select c.body, c.sender_id, c.created_at from public.chat_messages c
    where c.request_id = q.id order by c.created_at desc, c.id desc limit 1
  ) m on true
  -- Same participants the chat itself allows (see "Participants read chat").
  where q.status = 'approved'
    and (select auth.uid()) in (q.requester_id, r.owner_id)
  order by coalesce(m.created_at, q.created_at) desc;
$$;
revoke all on function public.my_conversations() from public, anon;
grant execute on function public.my_conversations() to authenticated;

create or replace function public.mark_chat_read(p_request_id uuid)
returns setof text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  convo_report uuid;
  partner uuid;
begin
  if me is null then return; end if;
  select r.id, case when r.owner_id = me then q.requester_id else r.owner_id end
    into convo_report, partner
    from public.search_requests q join public.lost_reports r on r.id = q.report_id
    where q.id = p_request_id and q.status = 'approved' and me in (q.requester_id, r.owner_id);
  -- Not your conversation: nothing to mark.
  if convo_report is null then return; end if;
  -- Text ids, so this works whatever type notifications.id uses.
  return query
    update public.notifications n set read_at = now()
    where n.user_id = me and n.type = 'chat_message' and n.read_at is null
      and n.report_id = convo_report and n.actor_id = partner
    returning n.id::text;
end;
$$;
revoke all on function public.mark_chat_read(uuid) from public, anon;
grant execute on function public.mark_chat_read(uuid) to authenticated;

-- Keeps the unread counts quick as notifications pile up.
create index if not exists notifications_unread_chat
  on public.notifications (user_id, report_id, actor_id)
  where type = 'chat_message' and read_at is null;

commit;