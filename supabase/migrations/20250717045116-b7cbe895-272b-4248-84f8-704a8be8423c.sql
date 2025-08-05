-- Enable pg_cron extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Schedule IMAP email fetching every 10 minutes
SELECT cron.schedule(
  'fetch-imap-emails-every-10-minutes',
  '*/10 * * * *', -- every 10 minutes
  $$
  SELECT
    net.http_post(
        url:='https://fdwwvbvqsnvjmueabdwp.supabase.co/functions/v1/fetch-imap-emails',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZkd3d2YnZxc252am11ZWFiZHdwIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1MjY3NDU2MiwiZXhwIjoyMDY4MjUwNTYyfQ.fINM5JJ_oGME6_x4HWZNvwJLojnkdS-sZLwLxu8rKJI"}'::jsonb,
        body:='{"scheduled": true}'::jsonb
    ) as request_id;
  $$
);