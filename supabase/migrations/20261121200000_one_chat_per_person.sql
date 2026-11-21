-- PinIt: one conversation per person, not one per search.
-- Joining a second search by the same owner (or them joining yours) used to
-- start a second chat. Messages are still stored per search request, so every
-- message stays tied to the item it was about and nothing is moved or
-- deleted: they are kept as a record, e.g. as proof if an item goes missing
-- after a finder had it. The app now shows all of them as one thread.
--
-- chat_thread(request):  every approved search two people share, in either
--                        direction, so the chat screen can load them together.
-- my_conversations():    now one row per person (replaces the per-search
--                        version from 20261121120000_messages_inbox.sql).
-- mark_chat_read(request): now clears every message notification from that
--                        person, since they're all in the one thread.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-21.

begin;

create or replace function public.chat_thread(p_request_id uuid)
returns table (
  request_id uuid,
  report_id uuid,
  report_title text,
  report_status text,
  i_own_report boolean,
  joined_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  partner uuid;
begin
  if me is null then return; end if;
  -- Only someone in this chat can ask; the other person is the partner.
  select case when r.owner_id = me then q.requester_id else r.owner_id end into partner
    from public.search_requests q join public.lost_reports r on r.id = q.report_id
    where q.id = p_request_id and q.status = 'approved' and me in (q.requester_id, r.owner_id);
  if partner is null then return; end if;

  return query
    select q.id, r.id, r.title, r.status, r.owner_id = me, q.created_at
    from public.search_requests q join public.lost_reports r on r.id = q.report_id
    where q.status = 'approved'
      and ((q.requester_id = me and r.owner_id = partner)
        or (q.requester_id = partner and r.owner_id = me))
    order by q.created_at;
end;
$$;
revoke all on function public.chat_thread(uuid) from public, anon;
grant execute on function public.chat_thread(uuid) to authenticated;

-- Its columns change (search_count is new), so it has to be dropped first.
drop function if exists public.my_conversations();
create function public.my_conversations()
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
    coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture'),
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
revoke all on function public.my_conversations() from public, anon;
grant execute on function public.my_conversations() to authenticated;

create or replace function public.mark_chat_read(p_request_id uuid)
returns setof text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  partner uuid;
begin
  if me is null then return; end if;
  select case when r.owner_id = me then q.requester_id else r.owner_id end into partner
    from public.search_requests q join public.lost_reports r on r.id = q.report_id
    where q.id = p_request_id and q.status = 'approved' and me in (q.requester_id, r.owner_id);
  -- Not your conversation: nothing to mark.
  if partner is null then return; end if;
  -- Every message notification from them: they're all in this one thread.
  return query
    update public.notifications n set read_at = now()
    where n.user_id = me and n.type = 'chat_message' and n.read_at is null
      and n.actor_id = partner
    returning n.id::text;
end;
$$;
revoke all on function public.mark_chat_read(uuid) from public, anon;
grant execute on function public.mark_chat_read(uuid) to authenticated;

commit;