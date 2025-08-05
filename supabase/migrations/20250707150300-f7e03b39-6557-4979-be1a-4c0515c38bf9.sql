-- Create table to store workspace support email configurations
CREATE TABLE public.workspace_email_configs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL,
  support_email TEXT NOT NULL,
  cloudmailin_address TEXT NOT NULL DEFAULT 'support@your-domain.cloudmailin.net',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(workspace_id)
);

-- Enable Row Level Security
ALTER TABLE public.workspace_email_configs ENABLE ROW LEVEL SECURITY;

-- Create policies for workspace email configs
CREATE POLICY "Users can view email configs in their workspace" 
ON public.workspace_email_configs 
FOR SELECT 
USING (is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Users can create email configs for their workspace" 
ON public.workspace_email_configs 
FOR INSERT 
WITH CHECK (is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Users can update email configs in their workspace" 
ON public.workspace_email_configs 
FOR UPDATE 
USING (is_workspace_member(workspace_id, auth.uid()));

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_workspace_email_configs_updated_at
BEFORE UPDATE ON public.workspace_email_configs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();