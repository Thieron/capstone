begin;

-- Existing reports get true, so they keep working exactly as before.
alter table public.lost_reports
  add column if not exists requires_approval boolean not null default true;

-- lost_reports grants privileges column by column, and those don't cover new
-- columns (same cause as the earlier "permission denied" errors).
grant select (requires_approval) on public.lost_reports to anon, authenticated;
grant insert (requires_approval) on public.lost_reports to authenticated;

-- Joining a search that doesn't need approval saves the request as approved
-- instead of pending. The app can't write status itself (it only has insert on
-- report_id and requester_id), so this trigger is the only way it gets set.
create or replace function public.auto_approve_search_request()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.lost_reports r
    where r.id = new.report_id and not r.requires_approval
  ) then
    new.status := 'approved';
  end if;
  return new;
end;
$$;
revoke all on function public.auto_approve_search_request() from public, anon, authenticated;

drop trigger if exists auto_approve_search_request on public.search_requests;
create trigger auto_approve_search_request before insert on public.search_requests
  for each row execute function public.auto_approve_search_request();

-- The join rule from 202610210002_search_requests.sql accepted only pending
-- requests. It now also accepts an approved one, but only for a search that
-- doesn't need approval. Everything else in the rule is unchanged.
drop policy if exists "Non owners request to join" on public.search_requests;
create policy "Non owners request to join" on public.search_requests for insert to authenticated
with check (requester_id = (select auth.uid()) and exists (
  select 1 from public.lost_reports r where r.id = report_id
  and r.owner_id <> (select auth.uid()) and r.status = 'active' and r.expires_at > now()
  and (search_requests.status = 'pending'
    or (search_requests.status = 'approved' and not r.requires_approval))
));

commit;