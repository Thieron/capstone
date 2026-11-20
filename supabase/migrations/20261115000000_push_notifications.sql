-- Source / AI Citation
-- Stores each device's Expo push token and pushes every new notification row to the recipient's phones
-- AI Use: Generated with Claude on 2026-11-15
-- Prompt: using the existing notification system which only notifies in app, implement functionality that pushes a notification to the mobile device
begin;

-- pg_net makes async HTTP calls from Postgres; its functions live in the "net" schema.
create extension if not exists pg_net with schema extensions;

-- One row per device. The token is the key, so a phone that signs into a
-- different account moves to that account instead of notifying both.
create table public.push_tokens (
  token text primary key check (length(token) between 1 and 300),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now()
);
create index push_tokens_user_id_idx on public.push_tokens(user_id);
alter table public.push_tokens enable row level security;
-- No direct client access; the app goes through the two functions below.
revoke all on public.push_tokens from anon, authenticated;

create function public.register_push_token(p_token text, p_platform text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in to register for push notifications.'; end if;
  insert into public.push_tokens (token, user_id, platform, updated_at)
  values (p_token, auth.uid(), p_platform, now())
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end $$;

create function public.unregister_push_token(p_token text)
returns void language sql security definer set search_path = '' as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;

revoke all on function public.register_push_token(text, text) from public, anon;
revoke all on function public.unregister_push_token(text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;

-- Sends the new notification to every device the recipient has registered.
-- net.http_post only queues the request, so inserts never wait on or fail because of Expo.
-- Replies (including DeviceNotRegistered errors) land in net._http_response.
create function public.push_notification()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  messages jsonb;
begin
  select jsonb_agg(jsonb_build_object(
           'to', t.token,
           'title', new.title,
           'body', new.body,
           'sound', 'default',
           'channelId', 'default',
           'data', jsonb_build_object('notificationId', new.id, 'reportId', new.report_id, 'type', new.type)))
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

revoke all on function public.push_notification() from public, anon, authenticated;

create trigger notifications_push after insert on public.notifications
  for each row execute function public.push_notification();

commit;
