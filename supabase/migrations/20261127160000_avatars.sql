-- PinIt avatars: a profile photo that survives a reload.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-27.
--
-- Apply with `supabase db push`, or paste into the Supabase SQL editor.
-- Safe to re-run.
--
-- Design notes
-- * The bucket mirrors report-photos: public to read, and writes limited to
--   a folder named after the uploader's own id. The folder rule is what
--   stops one account overwriting another's picture, and it is enforced by
--   storage policy rather than by the client picking a sensible path.
-- * The URL itself lives in auth.users.raw_user_meta_data.avatar_url, set
--   by the client through supabase.auth.updateUser. There is no profiles
--   table to add, and the chat header already reads avatar_url from there,
--   so the read path mostly exists.
-- * Public, not private. A profile picture shown beside a name in a feed
--   has to be fetchable without a signed URL per row, and these are the same
--   pictures already shown in chat.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
-- do update, not do nothing. If this bucket already exists, perhaps made by
-- hand in the dashboard, "do nothing" silently keeps whatever settings it
-- had. A private bucket then accepts every upload and serves nothing back,
-- which looks like a broken photo rather than a misconfigured bucket.
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- storage.foldername(name)[1] is the first path segment. Writes are allowed
-- only where that segment is the caller's own id, so the path cannot be
-- forged into someone else's folder.
drop policy if exists "Upload own avatar" on storage.objects;
create policy "Upload own avatar" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Replacing a picture writes a new file and deletes the old one, so update
-- and delete are both needed, and both stay inside the caller's folder.
drop policy if exists "Replace own avatar" on storage.objects;
create policy "Replace own avatar" on storage.objects for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Remove own avatar" on storage.objects;
create policy "Remove own avatar" on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Anyone can read one, which is what makes it usable beside a name in a feed
-- without a signed URL per row.
drop policy if exists "Read avatars" on storage.objects;
create policy "Read avatars" on storage.objects for select to anon, authenticated
  using (bucket_id = 'avatars');
