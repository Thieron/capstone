begin;

-- A display-name snapshot, not an authorization identity. owner_id still controls access.
alter table public.lost_reports add column owner_name text not null default 'Unknown user';

update public.lost_reports as report
set owner_name = coalesce(
  nullif(trim(owner.raw_user_meta_data ->> 'full_name'), ''),
  nullif(trim(owner.raw_user_meta_data ->> 'name'), ''),
  nullif(trim(owner.raw_user_meta_data ->> 'username'), ''),
  'Unknown user'
)
from auth.users as owner
where owner.id = report.owner_id;

-- Derive the name on the server, including reports posted by older app versions.
-- Only the name is copied; auth records and email addresses remain private.
create function public.set_report_owner_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select coalesce(
    nullif(trim(owner.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(owner.raw_user_meta_data ->> 'name'), ''),
    nullif(trim(owner.raw_user_meta_data ->> 'username'), ''),
    'Unknown user'
  ) into new.owner_name
  from auth.users as owner where owner.id = new.owner_id;
  new.owner_name := coalesce(new.owner_name, 'Unknown user');
  return new;
end;
$$;

revoke all on function public.set_report_owner_name() from public, anon, authenticated;
create trigger set_report_owner_name
before insert on public.lost_reports
for each row execute function public.set_report_owner_name();

commit;
