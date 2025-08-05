-- Enable pg_cron extension for scheduled tasks
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Create a cron job to process email auto-replies every 5 minutes
SELECT cron.schedule(
  'process-email-auto-replies',
  '*/5 * * * *', -- Every 5 minutes
  $$
  SELECT
    net.http_post(
        url:='https://fheomnbinyecepcaignb.supabase.co/functions/v1/process-email-auto-replies',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZoZW9tbmJpbnllY2VwY2FpZ25iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTE4NzgwMjYsImV4cCI6MjA2NzQ1NDAyNn0.LE-pcKRY6JAIj1mL3jFjvf4NftdEMHbddrKvrgR0ynw"}'::jsonb,
        body:='{"scheduled": true}'::jsonb
    ) as request_id;
  $$
);