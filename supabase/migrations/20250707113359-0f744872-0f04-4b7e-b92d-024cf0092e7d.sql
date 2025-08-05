-- Initialize assistant for existing workspace
DO $$
DECLARE
  workspace_record RECORD;
BEGIN
  -- Get the workspace that needs initialization
  SELECT id, name INTO workspace_record
  FROM public.workspaces 
  WHERE assistant_id IS NULL OR vector_store_id IS NULL
  LIMIT 1;
  
  IF workspace_record.id IS NOT NULL THEN
    -- Call the initialize-assistant function via HTTP
    PERFORM
      net.http_post(
        url := 'https://fheomnbinyecepcaignb.supabase.co/functions/v1/initialize-assistant',
        headers := '{"Content-Type": "application/json"}'::jsonb,
        body := json_build_object(
          'workspace_id', workspace_record.id,
          'workspace_name', workspace_record.name
        )::jsonb
      );
  END IF;
END $$;