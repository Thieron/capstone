begin;
create table public.search_requests (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.lost_reports(id) on delete cascade,
  requester_id uuid not null references auth.users(id) on delete cascade,
  requester_name text not null default 'Unknown user',
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default now(),
  unique (report_id, requester_id)
);
create index search_requests_requester_idx on public.search_requests(requester_id);
alter table public.search_requests enable row level security;
revoke all on public.search_requests from public, anon, authenticated;
grant select on public.search_requests to authenticated;
grant insert (report_id, requester_id) on public.search_requests to authenticated;
grant update (status) on public.search_requests to authenticated;
create policy "Participants read search requests" on public.search_requests for select to authenticated
using (requester_id = (select auth.uid()) or exists (
  select 1 from public.lost_reports r where r.id = report_id and r.owner_id = (select auth.uid())
));
create policy "Non owners request to join" on public.search_requests for insert to authenticated
with check (requester_id = (select auth.uid()) and status = 'pending' and exists (
  select 1 from public.lost_reports r where r.id = report_id
  and r.owner_id <> (select auth.uid()) and r.status = 'active' and r.expires_at > now()
));
create policy "Owners decide pending requests" on public.search_requests for update to authenticated
using (status = 'pending' and exists (
  select 1 from public.lost_reports r where r.id = report_id and r.owner_id = (select auth.uid())
))
with check (status in ('approved', 'declined') and exists (
  select 1 from public.lost_reports r where r.id = report_id and r.owner_id = (select auth.uid())
));
create function public.set_search_request_name() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(u.raw_user_meta_data ->> 'name'), ''),
    nullif(trim(u.raw_user_meta_data ->> 'username'), ''), 'Unknown user')
  into new.requester_name from auth.users u where u.id = new.requester_id;
  new.requester_name := coalesce(new.requester_name, 'Unknown user');
  return new;
end;
$$;
revoke all on function public.set_search_request_name() from public, anon, authenticated;
create trigger set_search_request_name before insert on public.search_requests
for each row execute function public.set_search_request_name();
commit;
