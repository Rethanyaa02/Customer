-- Create table for IMAP/SMTP email configurations
CREATE TABLE public.workspace_imap_smtp_configs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL,
  sender_name TEXT NOT NULL,
  sender_email TEXT NOT NULL,
  username TEXT NOT NULL,
  password TEXT NOT NULL,
  smtp_host TEXT NOT NULL,
  smtp_port INTEGER NOT NULL DEFAULT 587,
  imap_host TEXT NOT NULL,
  imap_port INTEGER NOT NULL DEFAULT 993,
  auto_reply_enabled BOOLEAN NOT NULL DEFAULT false,
  auto_reply_delay_minutes INTEGER NOT NULL DEFAULT 60,
  auto_close_enabled BOOLEAN NOT NULL DEFAULT false,
  auto_close_duration INTEGER NOT NULL DEFAULT 1440,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT workspace_imap_smtp_configs_workspace_id_fkey 
    FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE
);

-- Enable Row Level Security
ALTER TABLE public.workspace_imap_smtp_configs ENABLE ROW LEVEL SECURITY;

-- Create policies for user access
CREATE POLICY "Users can view their workspace email config" 
ON public.workspace_imap_smtp_configs 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_members.workspace_id = workspace_imap_smtp_configs.workspace_id 
    AND workspace_members.user_id = auth.uid()
  )
);

CREATE POLICY "Users can create email config for their workspace" 
ON public.workspace_imap_smtp_configs 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_members.workspace_id = workspace_imap_smtp_configs.workspace_id 
    AND workspace_members.user_id = auth.uid() 
    AND workspace_members.role IN ('admin', 'agent')
  )
);

CREATE POLICY "Users can update their workspace email config" 
ON public.workspace_imap_smtp_configs 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_members.workspace_id = workspace_imap_smtp_configs.workspace_id 
    AND workspace_members.user_id = auth.uid() 
    AND workspace_members.role IN ('admin', 'agent')
  )
);

CREATE POLICY "Users can delete their workspace email config" 
ON public.workspace_imap_smtp_configs 
FOR DELETE 
USING (
  EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_members.workspace_id = workspace_imap_smtp_configs.workspace_id 
    AND workspace_members.user_id = auth.uid() 
    AND workspace_members.role IN ('admin', 'agent')
  )
);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_workspace_imap_smtp_configs_updated_at
BEFORE UPDATE ON public.workspace_imap_smtp_configs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create unique constraint to ensure one config per workspace
ALTER TABLE public.workspace_imap_smtp_configs 
ADD CONSTRAINT workspace_imap_smtp_configs_workspace_id_unique 
UNIQUE (workspace_id);