-- Source / AI Citation
-- Turns on Supabase Realtime for lost_reports so new and changed reports reach open apps without a refresh
-- AI Use: Generated with Claude on 2026-11-20
-- Prompt: search zone notifications only fire after refreshing so the new report shows up make new reports appear live

-- Realtime still applies the table's RLS, so friends-only reports only reach
-- people who are allowed to see them.
alter publication supabase_realtime add table public.lost_reports;
