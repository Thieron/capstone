-- Local disposable PostgreSQL only: minimal stand-ins for Supabase's built-in schemas.
\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated;
grant select, insert, delete on storage.objects to authenticated;
create function storage.foldername(text) returns text[] language sql immutable as
  $$ select string_to_array($1, '/') $$;
-- Supabase may grant broad table privileges by default. The migration must narrow them.
alter default privileges in schema public grant all on tables to anon, authenticated;
\ir ../supabase/migrations/202609230001_lost_reports.sql
insert into auth.users values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into public.lost_reports (owner_id, title, description) values (auth.uid(), 'Lost keys', 'Blue key ring');
update public.lost_reports set status = 'resolved';
update public.lost_reports set expires_at = expires_at + interval '24 hours';
reset role;
-- Simulate a fresh login, proving data survives beyond the creating session's auth state.
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ begin
  if (select count(*) from public.lost_reports where owner_id = auth.uid() and status = 'resolved') <> 1 then
    raise exception 'Saved report missing after login';
  end if;
end $$;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ declare affected integer; begin
  update public.lost_reports set status = 'active';
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Another user modified the report'; end if;
  begin
    insert into public.lost_reports(owner_id, title, description)
      values ('11111111-1111-1111-1111-111111111111', 'Forged', 'Forged');
    raise exception 'Owner spoofing allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.lost_reports set owner_id = auth.uid();
    raise exception 'Owner update allowed';
  exception when insufficient_privilege then null;
  end;
end $$;
insert into storage.objects(bucket_id, name) values ('report-photos', auth.uid()::text || '/photo.jpeg');
do $$ begin
  begin
    insert into storage.objects(bucket_id, name) values ('report-photos', '11111111-1111-1111-1111-111111111111/forged.jpeg');
    raise exception 'Photo owner spoofing allowed';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set role anon;
do $$ begin
  if (select count(*) from public.lost_reports) <> 1 then raise exception 'Guest feed broken'; end if;
  begin
    insert into public.lost_reports(title, description) values ('Guest', 'Guest');
    raise exception 'Guest write allowed';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
select 'Report persistence and ownership checks passed' as result;
