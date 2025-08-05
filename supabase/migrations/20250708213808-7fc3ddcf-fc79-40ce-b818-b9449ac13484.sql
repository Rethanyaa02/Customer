-- Update the handle_new_user function to handle launch offer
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
  request_id bigint;
  is_launch_offer BOOLEAN;
  initial_credits INTEGER;
  subscription_plan TEXT;
  subscription_end_date TIMESTAMP WITH TIME ZONE;
BEGIN
  -- Check if this is a launch offer signup
  is_launch_offer := COALESCE((NEW.raw_user_meta_data ->> 'launch_offer')::boolean, false);
  
  -- Set initial credits and subscription based on launch offer
  IF is_launch_offer THEN
    initial_credits := 1000;
    subscription_plan := 'explore';
    subscription_end_date := now() + INTERVAL '1 month';
  ELSE
    initial_credits := 100;
    subscription_plan := 'none';
    subscription_end_date := NULL;
  END IF;
  
  -- Insert profile
  INSERT INTO public.profiles (user_id, email, full_name)
  VALUES (
    NEW.id, 
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', split_part(NEW.email, '@', 1))
  );
  
  -- Create workspace for new user with appropriate credits and subscription
  company_name := NEW.raw_user_meta_data ->> 'company';
  IF company_name IS NOT NULL AND company_name != '' THEN
    workspace_name := company_name || '''s Workspace';
  ELSE
    workspace_name := COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1)) || '''s Workspace';
  END IF;
  
  INSERT INTO public.workspaces (name, owner_id, credits, subscription_plan, subscription_end)
  VALUES (workspace_name, NEW.id, initial_credits, subscription_plan, subscription_end_date)
  RETURNING id INTO workspace_id;
  
  -- Add user as admin of their workspace
  INSERT INTO public.workspace_members (workspace_id, user_id, role, joined_at)
  VALUES (workspace_id, NEW.id, 'admin', now());
  
  -- Initialize OpenAI Assistant in background
  BEGIN
    SELECT INTO request_id net.http_post(
      url := 'https://fheomnbinyecepcaignb.supabase.co/functions/v1/initialize-assistant-background',
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := json_build_object(
        'workspace_id', workspace_id,
        'workspace_name', workspace_name
      )::jsonb
    );
    
    RAISE LOG 'Background assistant initialization started with request ID: %', request_id;
  EXCEPTION WHEN OTHERS THEN
    -- Log the error but don't fail user creation
    RAISE WARNING 'Failed to start background assistant initialization for workspace %: %', workspace_id, SQLERRM;
  END;
  
  RETURN NEW;
END;
$function$;