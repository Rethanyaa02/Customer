-- Create table for conversation auto-close settings
CREATE TABLE public.conversation_auto_close_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL,
  channel_type TEXT NOT NULL, -- 'chat', 'email', 'whatsapp'
  auto_close_enabled BOOLEAN NOT NULL DEFAULT true,
  auto_close_duration INTEGER NOT NULL, -- in minutes
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(workspace_id, channel_type)
);

-- Enable RLS
ALTER TABLE public.conversation_auto_close_settings ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view auto-close settings in their workspace" 
ON public.conversation_auto_close_settings 
FOR SELECT 
USING (is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Users can create auto-close settings for their workspace" 
ON public.conversation_auto_close_settings 
FOR INSERT 
WITH CHECK (is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Users can update auto-close settings in their workspace" 
ON public.conversation_auto_close_settings 
FOR UPDATE 
USING (is_workspace_member(workspace_id, auth.uid()));

-- Add trigger for updated_at
CREATE TRIGGER update_conversation_auto_close_settings_updated_at
BEFORE UPDATE ON public.conversation_auto_close_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default settings for existing workspaces
INSERT INTO public.conversation_auto_close_settings (workspace_id, channel_type, auto_close_duration)
SELECT 
  w.id as workspace_id,
  channel.channel_type,
  CASE 
    WHEN channel.channel_type = 'chat' THEN 30
    WHEN channel.channel_type = 'email' THEN 10080 -- 7 days in minutes
    WHEN channel.channel_type = 'whatsapp' THEN 1440 -- 24 hours in minutes
  END as auto_close_duration
FROM public.workspaces w
CROSS JOIN (
  VALUES ('chat'), ('email'), ('whatsapp')
) AS channel(channel_type);