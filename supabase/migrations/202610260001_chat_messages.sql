begin;
create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.search_requests(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null check (length(client_id) between 1 and 100),
  body text not null check (length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  unique (sender_id, client_id)
);
create index chat_messages_history on public.chat_messages(request_id, created_at desc, id desc);
alter table public.chat_messages enable row level security;
revoke all on public.chat_messages from public, anon, authenticated;
grant select on public.chat_messages to authenticated;
grant insert (request_id, sender_id, client_id, body) on public.chat_messages to authenticated;
create policy "Participants read chat" on public.chat_messages for select to authenticated using (
  exists (select 1 from public.search_requests q join public.lost_reports r on r.id = q.report_id
  where q.id = request_id and q.status = 'approved'
  and (q.requester_id = (select auth.uid()) or r.owner_id = (select auth.uid())))
);
create policy "Participants send chat" on public.chat_messages for insert to authenticated with check (
  sender_id = (select auth.uid()) and exists (
  select 1 from public.search_requests q join public.lost_reports r on r.id = q.report_id
  where q.id = request_id and q.status = 'approved'
  and (q.requester_id = (select auth.uid()) or r.owner_id = (select auth.uid())))
);
-- Return only the other participant's display fields, never their auth record/email.
create function public.chat_partner(search_request_id uuid)
returns table (name text, avatar_url text, report_id uuid, report_title text)
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(u.raw_user_meta_data->>'name'), ''),
    nullif(trim(u.raw_user_meta_data->>'username'), ''), 'Unknown user'),
    coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture'), r.id, r.title
  from public.search_requests q join public.lost_reports r on r.id = q.report_id
  join auth.users u on u.id = case when auth.uid() = r.owner_id then q.requester_id else r.owner_id end
  where q.id = search_request_id and q.status = 'approved'
  and (auth.uid() = r.owner_id or auth.uid() = q.requester_id);
$$;
revoke all on function public.chat_partner(uuid) from public, anon;
grant execute on function public.chat_partner(uuid) to authenticated;
do $$ begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  alter publication supabase_realtime add table public.chat_messages;
end $$;
commit;
