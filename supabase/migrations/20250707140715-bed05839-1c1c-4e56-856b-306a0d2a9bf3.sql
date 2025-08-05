-- Create widget configurations table
CREATE TABLE public.widget_configurations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  position TEXT NOT NULL DEFAULT 'bottom-right',
  assistant_name TEXT NOT NULL DEFAULT 'Support Assistant',
  profile_image_url TEXT,
  bubble_color TEXT NOT NULL DEFAULT '#2563eb',
  window_size TEXT NOT NULL DEFAULT 'small',
  opening_message TEXT NOT NULL DEFAULT 'Hello! I''m here to help. How can I assist you today?',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(workspace_id)
);

-- Enable RLS
ALTER TABLE public.widget_configurations ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view widget config for their workspace" 
ON public.widget_configurations 
FOR SELECT 
USING (is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Users can create widget config for their workspace" 
ON public.widget_configurations 
FOR INSERT 
WITH CHECK (is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Users can update widget config for their workspace" 
ON public.widget_configurations 
FOR UPDATE 
USING (is_workspace_member(workspace_id, auth.uid()));

-- Add trigger for automatic timestamp updates
CREATE TRIGGER update_widget_configurations_updated_at
BEFORE UPDATE ON public.widget_configurations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();