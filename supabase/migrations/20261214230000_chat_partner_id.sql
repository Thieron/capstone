-- Give chat_partner the partner's user id. Quality-of-life pass.
-- AI Use: Generated with Claude on 2026-12-14. Safe to re-run.
--
-- The chat header shows who you are talking to but could not link to them,
-- because this function returned a name and a photo and no id. Every other
-- place a person appears in the app opens their profile; this was the hole.
--
-- The return type changes, so the function has to be dropped rather than
-- replaced. Nothing else calls it; the client reads it directly.

drop function if exists public.chat_partner(uuid);

create function public.chat_partner(search_request_id uuid)
returns table (id uuid, name text, avatar_url text, report_id uuid, report_title text)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id,
    public.friend_display_name(u.raw_user_meta_data, u.email),
    public.profile_avatar_url(u.raw_user_meta_data),
    r.id,
    r.title
  from public.search_requests q
  join public.lost_reports r on r.id = q.report_id
  join auth.users u
    on u.id = case when auth.uid() = r.owner_id then q.requester_id else r.owner_id end
  where q.id = search_request_id
    and q.status = 'approved'
    and (auth.uid() = r.owner_id or auth.uid() = q.requester_id);
$$;

revoke all on function public.chat_partner(uuid) from public, anon;
grant execute on function public.chat_partner(uuid) to authenticated;
