-- A Venmo handle so an approved searcher can request the reward in one tap.
-- Issue #22. AI Use: Generated with Claude on 2026-12-14. Safe to re-run.
--
-- Its own table rather than a column on lost_reports. A handle is a real
-- name attached to a real payment account, and every row of lost_reports
-- goes out to the whole feed. A separate table gets its own policy, so the
-- handle reaches the owner and the people they approved, and nobody else.
--
-- The link is a charge, not a payment. The finder asks, the poster approves
-- it inside Venmo. PinIt never moves money and never sees whether it moved.

create table if not exists public.report_payouts (
  report_id uuid primary key
    references public.lost_reports (id) on delete cascade,
  venmo_handle text not null,
  created_at timestamptz not null default now(),
  -- Venmo usernames are 5 to 30 of letters, digits, hyphen, underscore.
  constraint report_payouts_handle_check
    check (venmo_handle ~ '^[A-Za-z0-9_-]{5,30}$')
);

alter table public.report_payouts enable row level security;

-- Security definer so the policies below do not re-enter lost_reports'
-- own policy, the way the search_requests recursion bit us before.
create or replace function public.is_report_owner(report_id_input uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.lost_reports r
    where r.id = report_id_input
      and r.owner_id = auth.uid()
  );
$$;

revoke all on function public.is_report_owner(uuid) from public, anon;
grant execute on function public.is_report_owner(uuid) to authenticated;

drop policy if exists report_payouts_select on public.report_payouts;
create policy report_payouts_select on public.report_payouts
  for select to authenticated
  using (
    public.is_report_owner(report_id)
    or public.is_approved_searcher(report_id)
  );

drop policy if exists report_payouts_write on public.report_payouts;
create policy report_payouts_write on public.report_payouts
  for all to authenticated
  using (public.is_report_owner(report_id))
  with check (public.is_report_owner(report_id));

-- A handle is only meaningful next to a reward on a lost report. Checked
-- here and not only in the form, because the form is not the only caller.
create or replace function public.require_reward_for_payout()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  select kind, reward_cents into r
  from public.lost_reports
  where id = new.report_id;

  if r.kind <> 'lost' or r.reward_cents is null then
    raise exception 'A payout handle needs a lost report with a reward'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.require_reward_for_payout() from public, anon, authenticated;

drop trigger if exists report_payouts_require_reward on public.report_payouts;
create trigger report_payouts_require_reward
  before insert or update on public.report_payouts
  for each row execute function public.require_reward_for_payout();

grant select, insert, update, delete on public.report_payouts to authenticated;
