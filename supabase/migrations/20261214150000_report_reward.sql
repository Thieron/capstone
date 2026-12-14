-- An optional reward the poster promises on a lost report. Issue #22.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-12-14.
--
-- Safe to re-run.
--
-- The app displays an amount and nothing else. It does not hold money, move
-- money, or guarantee that the poster pays, and there is no escrow. Anything
-- more would make PinIt a party to the transaction, which needs licensing a
-- student project cannot get.
--
-- Cents rather than a decimal, because money in a float rounds wrong. The
-- range runs from one dollar to two hundred. A floor stops a 1 cent reward
-- reading as an insult, and a ceiling stops someone posting a figure nobody
-- believes, which would cheapen every honest reward on the feed.
alter table public.lost_reports
  add column if not exists reward_cents integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'lost_reports_reward_cents_check'
      and conrelid = 'public.lost_reports'::regclass
  ) then
    alter table public.lost_reports
      add constraint lost_reports_reward_cents_check
      check (reward_cents is null or reward_cents between 100 and 20000);
  end if;
end;
$$;

-- A found report is somebody holding your item. Paying them to hand it back
-- is a different proposition, and not one this app should make, so the
-- column is refused there rather than merely hidden in the interface.
create or replace function public.reject_reward_on_found()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind = 'found' and new.reward_cents is not null then
    raise exception 'A found item cannot carry a reward'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.reject_reward_on_found() from public, anon, authenticated;

drop trigger if exists lost_reports_reject_reward_on_found on public.lost_reports;
create trigger lost_reports_reject_reward_on_found
  before insert or update of reward_cents, kind on public.lost_reports
  for each row execute function public.reject_reward_on_found();

-- Insert only. The owner sets it when posting and there is no screen to
-- change it afterwards, so granting update would hand out a permission
-- nothing uses. Adding an edit later is a two line migration.
grant insert (reward_cents) on public.lost_reports to authenticated;
