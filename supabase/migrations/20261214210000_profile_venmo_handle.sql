-- The Venmo handle belongs to the person, not to one report. Issue #22.
-- AI Use: Generated with Claude on 2026-12-14. Safe to re-run.
--
-- Supersedes 20261214180000_report_payout_handle.sql, which kept the handle
-- on the report and so could only ever serve one direction. Both people in
-- a reward owe or are owed, so both need a handle and both get a button:
-- the owner pays, or the searcher asks. Set once, in your account.

drop table if exists public.report_payouts cascade;
drop function if exists public.require_reward_for_payout() cascade;

create table if not exists public.user_payouts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  venmo_handle text not null,
  updated_at timestamptz not null default now(),
  constraint user_payouts_handle_check
    check (venmo_handle ~ '^[A-Za-z0-9_-]{5,30}$')
);

alter table public.user_payouts enable row level security;

-- The visibility rule, and the whole privacy story for this feature.
-- You see somebody's handle only when the two of you are on opposite
-- sides of the same rewarded report. It is deliberately symmetric: the
-- owner can pay the searcher, the searcher can ask the owner, and
-- nobody outside that pair sees either handle.
create or replace function public.shares_rewarded_search(other_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.lost_reports r
    join public.search_requests sr on sr.report_id = r.id
    where r.reward_cents is not null
      and sr.status = 'approved'
      and (
        (r.owner_id = auth.uid() and sr.requester_id = other_user)
        or (r.owner_id = other_user and sr.requester_id = auth.uid())
      )
  );
$$;

revoke all on function public.shares_rewarded_search(uuid) from public, anon;
grant execute on function public.shares_rewarded_search(uuid) to authenticated;

drop policy if exists user_payouts_select on public.user_payouts;
create policy user_payouts_select on public.user_payouts
  for select to authenticated
  using (user_id = auth.uid() or public.shares_rewarded_search(user_id));

drop policy if exists user_payouts_write on public.user_payouts;
create policy user_payouts_write on public.user_payouts
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.user_payouts to authenticated;

-- guard_report_edit used to delete the report's handle when the reward
-- was cleared. There is no per-report handle now, so that clause goes.
create or replace function public.guard_report_edit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'resolved' then
    raise exception 'A recovered report cannot be edited'
      using errcode = '23514';
  end if;

  if coalesce(new.reward_cents, 0) < coalesce(old.reward_cents, 0)
     and exists (
       select 1 from public.search_requests sr
       where sr.report_id = old.id and sr.status = 'approved'
     )
  then
    raise exception 'The reward cannot be lowered once you have approved a searcher'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_report_edit() from public, anon, authenticated;
