-- PinIt notification setting (Profile > Settings > Notifications):
--   all      - push for everything (the default, and how it worked before)
--   messages - push only for chat messages
--   off      - no pushes at all
-- It controls the alerts sent to your phone. The in-app Notifications list and
-- Messages page still update either way, so nothing is lost.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-21.

begin;

create table if not exists public.notification_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  push_level text not null default 'all' check (push_level in ('all', 'messages', 'off')),
  updated_at timestamptz not null default now()
);
alter table public.notification_settings enable row level security;
-- No direct access: the app reads and writes it through the two functions below.
revoke all on public.notification_settings from public, anon, authenticated;

-- The signed-in user's setting; 'all' until they change it.
create or replace function public.get_notification_level()
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select s.push_level from public.notification_settings s where s.user_id = (select auth.uid())),
    'all');
$$;
revoke all on function public.get_notification_level() from public, anon;
grant execute on function public.get_notification_level() to authenticated;

create or replace function public.set_notification_level(p_level text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in to change notification settings.'; end if;
  if p_level is null or p_level not in ('all', 'messages', 'off') then
    raise exception 'Unknown notification setting: %', p_level;
  end if;
  insert into public.notification_settings (user_id, push_level) values (me, p_level)
  on conflict (user_id) do update set push_level = excluded.push_level, updated_at = now();
  return p_level;
end;
$$;
revoke all on function public.set_notification_level(text) from public, anon;
grant execute on function public.set_notification_level(text) to authenticated;

-- Asked by the push trigger before it sends anything: does this person want a
-- push for this kind of notification? Database-only, the app can't call it.
create or replace function public.wants_push(p_user uuid, p_type text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case coalesce(
      (select s.push_level from public.notification_settings s where s.user_id = p_user), 'all')
    when 'off' then false
    when 'messages' then p_type = 'chat_message'
    else true
  end;
$$;
revoke all on function public.wants_push(uuid, text) from public, anon, authenticated;

-- push_notification() from 20261115000000_push_notifications.sql, unchanged
-- except for the first check, which skips people whose setting says no. The
-- notification row is still saved either way, so the in-app list updates.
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

commit;