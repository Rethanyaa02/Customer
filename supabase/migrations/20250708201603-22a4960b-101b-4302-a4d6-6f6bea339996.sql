-- Add auto-reply settings to workspace email configurations
ALTER TABLE public.workspace_email_configs 
ADD COLUMN auto_reply_enabled boolean NOT NULL DEFAULT false,
ADD COLUMN auto_reply_delay_minutes integer NOT NULL DEFAULT 60;

-- Add index for efficient querying of interactions that need auto-replies
CREATE INDEX idx_contact_interactions_auto_reply 
ON public.contact_interactions (workspace_id, created_at, interaction_type, status) 
WHERE interaction_type = 'email' AND status = 'active';

-- Create function to check if interaction needs auto-reply
CREATE OR REPLACE FUNCTION public.needs_auto_reply(
  interaction_id uuid,
  delay_minutes integer
) RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT 
    ci.created_at + INTERVAL '1 minute' * delay_minutes <= now()
    AND ci.interaction_type = 'email'
    AND ci.status = 'active'
    AND NOT EXISTS (
      SELECT 1 FROM public.contact_interactions ci2
      WHERE ci2.contact_id = ci.contact_id 
      AND ci2.workspace_id = ci.workspace_id
      AND ci2.created_at > ci.created_at
      AND ci2.metadata->>'sender' = 'agent'
      AND ci2.interaction_type = 'email'
    )
  FROM public.contact_interactions ci
  WHERE ci.id = interaction_id;
$$;