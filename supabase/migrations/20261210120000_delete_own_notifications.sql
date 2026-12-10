-- Source / AI Citation
-- Lets users delete their own notifications, so read ones can be cleared
-- AI Use: Generated with Claude on 2026-12-10
-- Prompt: add the ability to clear read notifications so they don't scroll indefinitely
--
-- Safe to re-run.
--
-- Until now notifications could only be marked read, never removed, so the
-- list grew forever. Users may delete only rows addressed to them.

begin;

grant delete on public.notifications to authenticated;

drop policy if exists "Delete own notifications" on public.notifications;
create policy "Delete own notifications" on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));

commit;
