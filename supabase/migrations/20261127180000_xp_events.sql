-- PinIt XP: a ledger of points earned, not a count recomputed from rows.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-13, revised 2026-11-27.
--
-- Apply with `supabase db push`, or paste into the Supabase SQL editor.
-- Safe to re-run.
--
-- Why this exists
-- XP was derived in the client by counting over the reports it could see.
-- That had two problems, and both are the kind that only show up once more
-- than one person uses the app.
--
-- 1. Friends-only reports are hidden by row-level security, so the count
--    depended on who was looking. Two people opened Ranks and saw different
--    XP for the same person.
-- 2. Deleting a report erased the points it earned, so tidying up old posts
--    lowered your reputation.
--
-- A ledger fixes both. Rows record that something happened, are never
-- updated or deleted, and are readable by everyone, so the total is the same
-- no matter who asks.

create table if not exists public.xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  user_name text not null default 'Unknown user',
  kind text not null check (kind in ('post', 'recovery', 'return', 'join')),
  points integer not null check (points > 0),
  -- Deliberately NOT "on delete cascade". Deleting the report that earned
  -- the points must leave the points standing. That is the entire purpose.
  report_id uuid references public.lost_reports(id) on delete set null,
  created_at timestamptz not null default now()
);

-- One award per user, per kind, per report. Every insert below is therefore
-- safe to retry, and the backfill can run more than once without inflating
-- anybody's score.
create unique index if not exists xp_events_once_idx
  on public.xp_events (user_id, kind, report_id) where report_id is not null;
create index if not exists xp_events_user_idx on public.xp_events (user_id);

alter table public.xp_events enable row level security;
revoke all on public.xp_events from public, anon, authenticated;
-- Read only. Points are written by the triggers below and never by the app,
-- so nobody can award XP to themselves.
grant select on public.xp_events to authenticated;
drop policy if exists "Read xp events" on public.xp_events;
create policy "Read xp events" on public.xp_events for select to authenticated using (true);

-- Posting is the baseline. Getting your own item back is worth more. Handing
-- back something that was never yours is worth the most, because it is the
-- act the whole app exists to encourage and the one that actually costs the
-- person something.
create or replace function public.award_report_xp()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.xp_events(user_id, user_name, kind, points, report_id)
    values (new.owner_id, new.owner_name, 'post', 10, new.id) on conflict do nothing;
    return null;
  end if;

  if new.status = 'resolved' and old.status is distinct from 'resolved' then
    if new.kind = 'found' then
      -- The poster found it and has now handed it over.
      insert into public.xp_events(user_id, user_name, kind, points, report_id)
      values (new.owner_id, new.owner_name, 'return', 40, new.id) on conflict do nothing;
    else
      -- Their own lost item came back.
      insert into public.xp_events(user_id, user_name, kind, points, report_id)
      values (new.owner_id, new.owner_name, 'recovery', 25, new.id) on conflict do nothing;

      -- And whoever dropped it off, when that was not the owner.
      if new.dropped_off_by is not null and new.dropped_off_by <> new.owner_id then
        insert into public.xp_events(user_id, user_name, kind, points, report_id)
        select new.dropped_off_by,
               public.friend_display_name(u.raw_user_meta_data, u.email),
               'return', 40, new.id
        from auth.users u where u.id = new.dropped_off_by
        on conflict do nothing;
      end if;
    end if;
  end if;
  return null;
end;
$$;
revoke all on function public.award_report_xp() from public, anon, authenticated;

drop trigger if exists award_report_xp on public.lost_reports;
create trigger award_report_xp after insert or update of status on public.lost_reports
for each row execute function public.award_report_xp();

create or replace function public.award_join_xp()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    insert into public.xp_events(user_id, user_name, kind, points, report_id)
    values (new.requester_id, new.requester_name, 'join', 15, new.report_id)
    on conflict do nothing;
  end if;
  return null;
end;
$$;
revoke all on function public.award_join_xp() from public, anon, authenticated;

drop trigger if exists award_join_xp on public.search_requests;
create trigger award_join_xp after update of status on public.search_requests
for each row execute function public.award_join_xp();

-- Backfill, so nobody resets to zero when this ships. Same rules as above,
-- and idempotent thanks to xp_events_once_idx.
insert into public.xp_events(user_id, user_name, kind, points, report_id)
select owner_id, owner_name, 'post', 10, id from public.lost_reports
on conflict do nothing;

insert into public.xp_events(user_id, user_name, kind, points, report_id)
select owner_id, owner_name, 'recovery', 25, id from public.lost_reports
where status = 'resolved' and kind <> 'found' on conflict do nothing;

insert into public.xp_events(user_id, user_name, kind, points, report_id)
select owner_id, owner_name, 'return', 40, id from public.lost_reports
where status = 'resolved' and kind = 'found' on conflict do nothing;

insert into public.xp_events(user_id, user_name, kind, points, report_id)
select r.dropped_off_by,
       public.friend_display_name(u.raw_user_meta_data, u.email),
       'return', 40, r.id
from public.lost_reports r join auth.users u on u.id = r.dropped_off_by
where r.status = 'resolved' and r.kind <> 'found'
  and r.dropped_off_by is not null and r.dropped_off_by <> r.owner_id
on conflict do nothing;

insert into public.xp_events(user_id, user_name, kind, points, report_id)
select requester_id, requester_name, 'join', 15, report_id from public.search_requests
where status = 'approved' on conflict do nothing;

-- The leaderboard becomes one query instead of a pass over every report in
-- the client. security_invoker keeps the reader's own permissions in force,
-- and the select policy above makes every row readable, which is the point:
-- the same totals for everyone.
drop view if exists public.xp_leaderboard;
create view public.xp_leaderboard with (security_invoker = true) as
select
  user_id,
  max(user_name) as user_name,
  sum(points)::int as xp,
  count(*) filter (where kind = 'post')::int as posted,
  count(*) filter (where kind = 'recovery')::int as recovered,
  count(*) filter (where kind = 'return')::int as returned,
  count(*) filter (where kind = 'join')::int as joined,
  rank() over (order by sum(points) desc)::int as rank
from public.xp_events
group by user_id;

grant select on public.xp_leaderboard to authenticated;
