-- Source / AI Citation
-- Turns on Supabase Realtime for the notifications table so new notifications show up live
-- AI Use: Generated with Claude on 2026-10-24
-- Prompt: implement live updates for notifications

-- Realtime still applies the table's RLS, so users only receive their own notifications.
alter publication supabase_realtime add table public.notifications;
