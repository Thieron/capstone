-- Let an owner correct a posted report. Issue #22 follow-on.
-- AI Use: Generated with Claude on 2026-12-14. Safe to re-run.
--
-- Only these three columns open up. status stays on its own path, the
-- expiry is still the extend RPC's alone, and kind, location and the
-- photo stay fixed: changing where a thing was lost after people have
-- been notified about the old spot is a different feature.

grant update (title, description, reward_cents) on public.lost_reports to authenticated;

create or replace function public.guard_report_edit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- A recovered report is a record of what happened. Editing it would
  -- rewrite history for everyone who took part.
  if old.status = 'resolved' then
    raise exception 'A recovered report cannot be edited'
      using errcode = '23514';
  end if;

  -- Raising a reward is fine at any time. Lowering or removing one after
  -- somebody agreed to go looking is the bait and switch this prevents.
  if coalesce(new.reward_cents, 0) < coalesce(old.reward_cents, 0)
     and exists (
       select 1 from public.search_requests sr
       where sr.report_id = old.id and sr.status = 'approved'
     )
  then
    raise exception 'The reward cannot be lowered once you have approved a searcher'
      using errcode = '23514';
  end if;

  -- A handle exists only to collect a reward. Take the reward away and
  -- the handle is a payment detail we are storing for no reason.
  if new.reward_cents is null and old.reward_cents is not null then
    delete from public.report_payouts where report_id = old.id;
  end if;

  return new;
end;
$$;

revoke all on function public.guard_report_edit() from public, anon, authenticated;

-- Scoped to the three editable columns, so marking a report recovered and
-- extending it are untouched by this.
drop trigger if exists lost_reports_guard_edit on public.lost_reports;
create trigger lost_reports_guard_edit
  before update of title, description, reward_cents on public.lost_reports
  for each row execute function public.guard_report_edit();
