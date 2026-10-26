-- Source / AI Citation
-- Migration file for creating the notifications table in Supabase
-- AI Use: Generated with Claude on 2026-10-24
-- Prompt: create the migration file for the notifications table in supabase based on the proposed plan for in-app notifications
begin;

-- In-app notifications. Each row belongs to one recipient (user_id).
-- actor_id is whoever caused it, and defaults to the signed-in user so it cannot be faked.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid default auth.uid() references auth.users(id) on delete set null,
  type text not null check (length(trim(type)) between 1 and 50),
  title text not null check (length(trim(title)) between 1 and 200),
  body text not null default '' check (length(body) <= 1000),
  report_id uuid references public.lost_reports(id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_id_created_at_idx on public.notifications(user_id, created_at desc);
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant insert (user_id, actor_id, type, title, body, report_id) on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy "Read own notifications" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
-- Any signed-in user can notify another user, but only as themselves.
create policy "Send notifications as yourself" on public.notifications for insert to authenticated
  with check (actor_id = (select auth.uid()));
create policy "Mark own notifications read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
commit;
