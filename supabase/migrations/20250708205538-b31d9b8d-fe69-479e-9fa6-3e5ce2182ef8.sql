-- Update the handle_new_user function to use company field for workspace naming
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  workspace_id UUID;
  workspace_name TEXT;
  company_name TEXT;
BEGIN
  -- Insert profile
  INSERT INTO public.profiles (user_id, email, full_name)
  VALUES (
    NEW.id, 
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', split_part(NEW.email, '@', 1))
  );
  
  -- Create workspace for new user using company name
  company_name := NEW.raw_user_meta_data ->> 'company';
  IF company_name IS NOT NULL AND company_name != '' THEN
    workspace_name := company_name || '''s Workspace';
  ELSE
    workspace_name := COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1)) || '''s Workspace';
  END IF;
  
  INSERT INTO public.workspaces (name, owner_id)
  VALUES (workspace_name, NEW.id)
  RETURNING id INTO workspace_id;
  
  -- Add user as admin of their workspace
  INSERT INTO public.workspace_members (workspace_id, user_id, role, joined_at)
  VALUES (workspace_id, NEW.id, 'admin', now());
  
  -- Initialize OpenAI Assistant (async call via HTTP) - using extensions.http_post
  BEGIN
    PERFORM
      extensions.http_post(
        url := 'https://fheomnbinyecepcaignb.supabase.co/functions/v1/initialize-assistant',
        headers := '{"Content-Type": "application/json"}'::jsonb,
        body := json_build_object(
          'workspace_id', workspace_id,
          'workspace_name', workspace_name
        )::jsonb
      );
  EXCEPTION WHEN OTHERS THEN
    -- Log the error but don't fail user creation
    RAISE WARNING 'Failed to initialize assistant for workspace %: %', workspace_id, SQLERRM;
  END;
  
  RETURN NEW;
END;
$function$;