-- First enable the http extension if not already enabled
CREATE EXTENSION IF NOT EXISTS http;

-- Update the handle_new_user function to use the correct http syntax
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
  http_request_id bigint;
BEGIN
  -- Insert profile
  INSERT INTO public.profiles (user_id, email, full_name)
  VALUES (
    NEW.id, 
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', split_part(NEW.email, '@', 1))
  );
  
  -- Create workspace for new user using company name with 100 initial credits
  company_name := NEW.raw_user_meta_data ->> 'company';
  IF company_name IS NOT NULL AND company_name != '' THEN
    workspace_name := company_name || '''s Workspace';
  ELSE
    workspace_name := COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1)) || '''s Workspace';
  END IF;
  
  INSERT INTO public.workspaces (name, owner_id, credits)
  VALUES (workspace_name, NEW.id, 100)
  RETURNING id INTO workspace_id;
  
  -- Add user as admin of their workspace
  INSERT INTO public.workspace_members (workspace_id, user_id, role, joined_at)
  VALUES (workspace_id, NEW.id, 'admin', now());
  
  -- Initialize OpenAI Assistant (async call via HTTP)
  BEGIN
    SELECT INTO http_request_id http.http_post(
      'https://fheomnbinyecepcaignb.supabase.co/functions/v1/initialize-assistant',
      json_build_object(
        'workspace_id', workspace_id,
        'workspace_name', workspace_name
      )::text,
      'application/json'::text,
      '{"Content-Type": "application/json"}'::text
    );
    
    RAISE LOG 'Assistant initialization request sent with ID: %', http_request_id;
  EXCEPTION WHEN OTHERS THEN
    -- Log the error but don't fail user creation
    RAISE WARNING 'Failed to initialize assistant for workspace %: %', workspace_id, SQLERRM;
  END;
  
  RETURN NEW;
END;
$function$;