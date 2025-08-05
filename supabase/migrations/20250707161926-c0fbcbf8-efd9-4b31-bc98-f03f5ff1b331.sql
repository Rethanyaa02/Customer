-- Create table for email sending configuration
CREATE TABLE public.workspace_email_sending_configs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  sending_domain TEXT NOT NULL,
  sending_email TEXT NOT NULL,
  resend_domain_id TEXT,
  domain_status TEXT DEFAULT 'pending', -- pending, verified, failed
  sender_verified BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(workspace_id)
);

-- Enable Row Level Security
ALTER TABLE public.workspace_email_sending_configs ENABLE ROW LEVEL SECURITY;

-- Create policies for workspace access
CREATE POLICY "Users can view their workspace email sending config" 
ON public.workspace_email_sending_configs 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.workspace_members 
    WHERE workspace_id = workspace_email_sending_configs.workspace_id 
    AND user_id = auth.uid()
  )
);

CREATE POLICY "Users can create their workspace email sending config" 
ON public.workspace_email_sending_configs 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.workspace_members 
    WHERE workspace_id = workspace_email_sending_configs.workspace_id 
    AND user_id = auth.uid()
    AND role IN ('admin', 'agent')
  )
);

CREATE POLICY "Users can update their workspace email sending config" 
ON public.workspace_email_sending_configs 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM public.workspace_members 
    WHERE workspace_id = workspace_email_sending_configs.workspace_id 
    AND user_id = auth.uid()
    AND role IN ('admin', 'agent')
  )
);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_workspace_email_sending_configs_updated_at
BEFORE UPDATE ON public.workspace_email_sending_configs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();