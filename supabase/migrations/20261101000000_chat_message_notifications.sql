-- Source / AI Citation
-- Sends the other chat participant a notification whenever a chat message is saved
-- AI Use: Generated with Claude on 2026-11-01
-- Prompt: implement a notification update whenever a message is sent between users
begin;

-- Runs as the table owner so it can look up the recipient and sender name without
-- exposing either to the client. Only fires for messages that were actually inserted,
-- so retried sends that hit the (sender_id, client_id) unique key never duplicate it.
create function public.notify_chat_message()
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

  select coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
                  nullif(trim(u.raw_user_meta_data->>'name'), ''),
                  nullif(trim(u.raw_user_meta_data->>'username'), ''), 'Someone')
    into sender_name from auth.users u where u.id = new.sender_id;

  insert into public.notifications (user_id, actor_id, type, title, body, report_id)
  values (recipient, new.sender_id, 'chat_message',
          left('New message from ' || coalesce(sender_name, 'Someone'), 200),
          left(new.body, 200), report);
  return new;
end $$;

revoke all on function public.notify_chat_message() from public, anon, authenticated;

create trigger chat_messages_notify after insert on public.chat_messages
  for each row execute function public.notify_chat_message();

commit;
