-- PinIt friends: a unique friend code per account, mutual friendships, and
-- the functions the app calls to read and change them.
--
-- AI Citation
-- AI Use: Generated with Claude on 2026-11-14.
--
-- Apply with `supabase db push`, or paste the whole file into the Supabase
-- SQL editor and run it once. Safe to re-run.
--
-- Design notes
-- * Codes are 8 characters from an alphabet with no look-alikes (no I, O, 0, 1),
--   shown as ABCD-2345. 32^8 is about 1.1 trillion codes.
-- * Adding someone by code makes you friends both ways right away. Having
--   the code means they shared it with you.
-- * Clients can only READ their own rows. Every write goes through the
--   security-definer functions below, which do all the checks server-side.

-- ------------------------------------------------------------------ tables

create table if not exists public.friend_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  display_name text not null default 'PinIt user',
  created_at timestamptz not null default now()
);

-- One row per direction, so "my friends" is a single primary-key lookup.
create table if not exists public.friendships (
  user_id uuid not null references auth.users (id) on delete cascade,
  friend_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

create index if not exists friendships_friend_id_idx on public.friendships (friend_id);

-- Every add attempt, kept for a day, so nobody can brute-force codes.
create table if not exists public.friend_add_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create index if not exists friend_add_attempts_user_time_idx
  on public.friend_add_attempts (user_id, attempted_at);

alter table public.friend_codes enable row level security;
alter table public.friendships enable row level security;
alter table public.friend_add_attempts enable row level security;

drop policy if exists "Read own friend code" on public.friend_codes;
create policy "Read own friend code" on public.friend_codes
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Read own friendships" on public.friendships;
create policy "Read own friendships" on public.friendships
  for select to authenticated using (user_id = (select auth.uid()));

-- No write policies on purpose, and no direct write grants either.
revoke insert, update, delete, truncate on public.friend_codes from anon, authenticated;
revoke insert, update, delete, truncate on public.friendships from anon, authenticated;
revoke all on public.friend_add_attempts from anon, authenticated;

-- ------------------------------------------------- internal helper functions

-- 8 random characters. gen_random_uuid() is cryptographically random; bytes 6
-- and 8 carry the UUID version/variant bits, so they are skipped.
create or replace function public.generate_friend_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := uuid_send(gen_random_uuid());
  i int;
  result text := '';
begin
  foreach i in array array[0, 1, 2, 3, 4, 5, 9, 10] loop
    result := result || substr(alphabet, 1 + get_byte(bytes, i) % 32, 1);
  end loop;
  return result;
end;
$$;

-- The name friends see: full name, then name, then the part of the email before @.
create or replace function public.friend_display_name(meta jsonb, email text)
returns text
language sql
immutable
set search_path = ''
as $$
  select left(coalesce(
    nullif(btrim(meta ->> 'full_name'), ''),
    nullif(btrim(meta ->> 'name'), ''),
    nullif(split_part(coalesce(email, ''), '@', 1), ''),
    'PinIt user'
  ), 60);
$$;

-- Returns the user's code, creating it on first use. Retries on the (very
-- rare) collision, and copes with two calls racing to create the same row.
create or replace function public.ensure_friend_code(uid uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  account record;
  shown_name text;
  existing text;
  candidate text;
begin
  select u.email, u.raw_user_meta_data into account from auth.users u where u.id = uid;
  if not found then
    raise exception 'unknown user %', uid;
  end if;
  shown_name := public.friend_display_name(account.raw_user_meta_data, account.email);

  select c.code into existing from public.friend_codes c where c.user_id = uid;
  if existing is not null then
    -- Keep the name friends see in step with the account.
    update public.friend_codes c set display_name = shown_name
      where c.user_id = uid and c.display_name is distinct from shown_name;
    return existing;
  end if;

  for attempt in 1..10 loop
    candidate := public.generate_friend_code();
    begin
      insert into public.friend_codes (user_id, code, display_name)
        values (uid, candidate, shown_name);
      return candidate;
    exception when unique_violation then
      -- Either the code was taken (loop and try another) or a parallel call
      -- already created this user's row (return it).
      select c.code into existing from public.friend_codes c where c.user_id = uid;
      if existing is not null then
        return existing;
      end if;
    end;
  end loop;

  raise exception 'could not generate a unique friend code';
end;
$$;

-- The signed-in, non-anonymous caller, or an error the app shows as "Sign in".
create or replace function public.require_friend_user()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  return me;
end;
$$;

-- ------------------------------------------------------ functions the app calls

-- supabase.rpc('get_my_friend_code') -> 'ABCD2345'
create or replace function public.get_my_friend_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  return public.ensure_friend_code(public.require_friend_user());
end;
$$;

-- supabase.rpc('add_friend', { friend_code }) -> { status, friend_id, display_name }
-- status: added | invalid_code | not_found | own_code | already_friends |
--         friend_limit | their_friend_limit | rate_limited
-- Returns a status instead of raising, so the attempt log below is kept even
-- when the add fails.
create or replace function public.add_friend(friend_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_friends constant int := 200;
  max_attempts constant int := 10;  -- per 10 minutes
  me uuid := public.require_friend_user();
  normalized text := upper(regexp_replace(coalesce(friend_code, ''), '[^A-Za-z0-9]', '', 'g'));
  target public.friend_codes%rowtype;
  recent int;
begin
  delete from public.friend_add_attempts a
    where a.user_id = me and a.attempted_at < now() - interval '1 day';

  select count(*) into recent from public.friend_add_attempts a
    where a.user_id = me and a.attempted_at > now() - interval '10 minutes';
  if recent >= max_attempts then
    return jsonb_build_object('status', 'rate_limited');
  end if;
  insert into public.friend_add_attempts (user_id) values (me);

  if normalized !~ '^[A-HJ-NP-Z2-9]{8}$' then
    return jsonb_build_object('status', 'invalid_code');
  end if;

  select * into target from public.friend_codes c where c.code = normalized;
  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;

  if target.user_id = me then
    return jsonb_build_object('status', 'own_code');
  end if;

  if exists (
    select 1 from public.friendships f where f.user_id = me and f.friend_id = target.user_id
  ) then
    return jsonb_build_object(
      'status', 'already_friends', 'friend_id', target.user_id, 'display_name', target.display_name);
  end if;

  if (select count(*) from public.friendships f where f.user_id = me) >= max_friends then
    return jsonb_build_object('status', 'friend_limit');
  end if;

  if (select count(*) from public.friendships f where f.user_id = target.user_id) >= max_friends then
    return jsonb_build_object('status', 'their_friend_limit', 'display_name', target.display_name);
  end if;

  insert into public.friendships (user_id, friend_id)
    values (me, target.user_id), (target.user_id, me)
    on conflict do nothing;

  return jsonb_build_object(
    'status', 'added', 'friend_id', target.user_id, 'display_name', target.display_name);
end;
$$;

-- supabase.rpc('remove_friend', { friend_user_id }) removes both directions.
create or replace function public.remove_friend(friend_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.require_friend_user();
begin
  delete from public.friendships f
    where (f.user_id = me and f.friend_id = friend_user_id)
       or (f.user_id = friend_user_id and f.friend_id = me);
end;
$$;

-- supabase.rpc('list_friends') -> [{ friend_id, display_name, since }]
create or replace function public.list_friends()
returns table (friend_id uuid, display_name text, since timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select f.friend_id, coalesce(c.display_name, 'PinIt user'), f.created_at
  from public.friendships f
  left join public.friend_codes c on c.user_id = f.friend_id
  where f.user_id = (select auth.uid())
  order by lower(coalesce(c.display_name, '')), f.created_at;
$$;

-- For row-level security on friends-only searches:
--   using (visibility = 'public' or owner_id = auth.uid() or public.is_friend(owner_id))
create or replace function public.is_friend(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.friendships f
    where f.user_id = (select auth.uid()) and f.friend_id = other
  );
$$;

-- --------------------------------------------------------- function access

revoke all on function public.generate_friend_code() from public, anon, authenticated;
revoke all on function public.friend_display_name(jsonb, text) from public, anon, authenticated;
revoke all on function public.ensure_friend_code(uuid) from public, anon, authenticated;
revoke all on function public.require_friend_user() from public, anon, authenticated;

revoke all on function public.get_my_friend_code() from public, anon;
revoke all on function public.add_friend(text) from public, anon;
revoke all on function public.remove_friend(uuid) from public, anon;
revoke all on function public.list_friends() from public, anon;
revoke all on function public.is_friend(uuid) from public, anon;

grant execute on function public.get_my_friend_code() to authenticated;
grant execute on function public.add_friend(text) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.list_friends() to authenticated;
grant execute on function public.is_friend(uuid) to authenticated;

-- ------------------------------------------- every account gets a code

create or replace function public.handle_new_user_friend_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(new.is_anonymous, false) then
    return new;
  end if;
  begin
    perform public.ensure_friend_code(new.id);
  exception when others then
    -- Never block a sign-up over this; the app creates the code on first use.
    raise warning 'friend code not created for %: %', new.id, sqlerrm;
  end;
  return new;
end;
$$;

revoke all on function public.handle_new_user_friend_code() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_friend_code on auth.users;
create trigger on_auth_user_created_friend_code
  after insert on auth.users
  for each row execute function public.handle_new_user_friend_code();

-- Backfill accounts that already exist.
do $$
declare
  account record;
begin
  for account in select u.id from auth.users u where not coalesce(u.is_anonymous, false) loop
    perform public.ensure_friend_code(account.id);
  end loop;
end;
$$;