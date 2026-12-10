-- Source / AI Citation
-- Deletes read notifications once they are more than 30 days old, every night
-- AI Use: Generated with Claude on 2026-12-10
-- Prompt: automatically clean up old read notifications so the list doesn't grow forever

-- Supabase's documented way to enable pg_cron.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;

-- 08:00 UTC is 3-4am in Virginia, when the app is quietest.
select cron.schedule(
  'expire-read-notifications',
  '0 8 * * *',
  $$
    delete from public.notifications
    where read_at is not null
      and created_at < now() - interval '30 days'
  $$
);
