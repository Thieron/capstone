-- Put the sender in the push payload.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-30.
--
-- Safe to re-run.
--
-- Found during QA. Tapping a message notification opened the item page
-- rather than the message, because the payload carried reportId and type but
-- not who sent it, and the tap handler falls back to the item for anything
-- carrying a reportId.
--
-- reportId on its own cannot identify the thread. Chats have been one per
-- person since 20261121200000, so an owner with several approved searchers
-- has several threads about the same report and reportId picks an arbitrary
-- one. actor_id is the sender, which names the thread exactly.
--
-- The function is otherwise exactly as it was.

create or replace function public.push_notification()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  messages jsonb;
begin
  -- Added 2026-11-21: respect Profile > Settings > Notifications.
  if not public.wants_push(new.user_id, new.type) then return new; end if;

  select jsonb_agg(jsonb_build_object(
           'to', t.token,
           'title', new.title,
           'body', new.body,
           'sound', 'default',
           'channelId', 'default',
           'data', jsonb_build_object('notificationId', new.id, 'reportId', new.report_id,
                                     'actorId', new.actor_id, 'type', new.type)))
    into messages
    from (select token from public.push_tokens
           where user_id = new.user_id order by updated_at desc limit 100) t;
  if messages is null then return new; end if;

  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    body := messages,
    headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
  );
  return new;
end $$;
