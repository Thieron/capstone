begin;

create table public.lost_reports (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  description text not null check (length(trim(description)) between 1 and 10000),
  location text not null default '',
  image_path text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  status text not null default 'active' check (status in ('active', 'resolved')),
  check (image_path is null or image_path like owner_id::text || '/%')
);
create index lost_reports_owner_id_idx on public.lost_reports(owner_id);
create index lost_reports_created_at_idx on public.lost_reports(created_at desc);
alter table public.lost_reports enable row level security;
revoke all on public.lost_reports from anon, authenticated;
grant select on public.lost_reports to anon, authenticated;
grant insert (owner_id, title, description, location, image_path) on public.lost_reports to authenticated;
grant update (status, expires_at) on public.lost_reports to authenticated;
create policy "Browse lost reports" on public.lost_reports for select to anon, authenticated using (true);
create policy "Create own lost reports" on public.lost_reports for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Update own lost reports" on public.lost_reports for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Photos are public, like the guest-accessible lost-item feed.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-photos', 'report-photos', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']);
create policy "Upload own report photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'report-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Read own report photo objects" on storage.objects for select to authenticated
  using (bucket_id = 'report-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Remove own report photos" on storage.objects for delete to authenticated
  using (bucket_id = 'report-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
commit;
