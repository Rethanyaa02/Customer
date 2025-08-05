-- Create workflows table
CREATE TABLE public.workflows (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create workflow steps table
CREATE TABLE public.workflow_steps (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  workflow_id UUID NOT NULL,
  step_type TEXT NOT NULL, -- 'trigger', 'condition', 'action'
  step_order INTEGER NOT NULL,
  configuration JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create workflow executions table to track when workflows run
CREATE TABLE public.workflow_executions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  workflow_id UUID NOT NULL,
  contact_interaction_id UUID,
  status TEXT NOT NULL DEFAULT 'running', -- 'running', 'completed', 'failed'
  result JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE
);

-- Enable RLS
ALTER TABLE public.workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_executions ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for workflows
CREATE POLICY "Users can view workflows in their workspace"
ON public.workflows FOR SELECT
USING (EXISTS (
  SELECT 1 FROM workspace_members
  WHERE workspace_members.workspace_id = workflows.workspace_id
  AND workspace_members.user_id = auth.uid()
));

CREATE POLICY "Users can create workflows in their workspace"
ON public.workflows FOR INSERT
WITH CHECK (EXISTS (
  SELECT 1 FROM workspace_members
  WHERE workspace_members.workspace_id = workflows.workspace_id
  AND workspace_members.user_id = auth.uid()
  AND workspace_members.role IN ('admin', 'agent')
));

CREATE POLICY "Users can update workflows in their workspace"
ON public.workflows FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM workspace_members
  WHERE workspace_members.workspace_id = workflows.workspace_id
  AND workspace_members.user_id = auth.uid()
  AND workspace_members.role IN ('admin', 'agent')
));

-- Create RLS policies for workflow steps
CREATE POLICY "Users can view workflow steps in their workspace"
ON public.workflow_steps FOR SELECT
USING (EXISTS (
  SELECT 1 FROM workflows
  JOIN workspace_members ON workspace_members.workspace_id = workflows.workspace_id
  WHERE workflows.id = workflow_steps.workflow_id
  AND workspace_members.user_id = auth.uid()
));

CREATE POLICY "Users can manage workflow steps in their workspace"
ON public.workflow_steps FOR ALL
USING (EXISTS (
  SELECT 1 FROM workflows
  JOIN workspace_members ON workspace_members.workspace_id = workflows.workspace_id
  WHERE workflows.id = workflow_steps.workflow_id
  AND workspace_members.user_id = auth.uid()
  AND workspace_members.role IN ('admin', 'agent')
));

-- Create RLS policies for workflow executions
CREATE POLICY "Users can view workflow executions in their workspace"
ON public.workflow_executions FOR SELECT
USING (EXISTS (
  SELECT 1 FROM workflows
  JOIN workspace_members ON workspace_members.workspace_id = workflows.workspace_id
  WHERE workflows.id = workflow_executions.workflow_id
  AND workspace_members.user_id = auth.uid()
));

CREATE POLICY "System can create workflow executions"
ON public.workflow_executions FOR INSERT
WITH CHECK (true);

CREATE POLICY "System can update workflow executions"
ON public.workflow_executions FOR UPDATE
USING (true);

-- Add foreign key constraints
ALTER TABLE public.workflow_steps
ADD CONSTRAINT workflow_steps_workflow_id_fkey
FOREIGN KEY (workflow_id) REFERENCES public.workflows(id) ON DELETE CASCADE;

ALTER TABLE public.workflow_executions
ADD CONSTRAINT workflow_executions_workflow_id_fkey
FOREIGN KEY (workflow_id) REFERENCES public.workflows(id) ON DELETE CASCADE;

ALTER TABLE public.workflow_executions
ADD CONSTRAINT workflow_executions_contact_interaction_id_fkey
FOREIGN KEY (contact_interaction_id) REFERENCES public.contact_interactions(id) ON DELETE SET NULL;

-- Add updated_at trigger for workflows
CREATE TRIGGER update_workflows_updated_at
BEFORE UPDATE ON public.workflows
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create the default human escalation workflow function
CREATE OR REPLACE FUNCTION public.create_default_escalation_workflow(workspace_id_param UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  workflow_id UUID;
BEGIN
  -- Create the human escalation workflow
  INSERT INTO public.workflows (workspace_id, name, description, is_active)
  VALUES (
    workspace_id_param,
    'Human Escalation',
    'Escalates conversations to human agents when customers request human support',
    true
  )
  RETURNING id INTO workflow_id;
  
  -- Add workflow steps
  INSERT INTO public.workflow_steps (workflow_id, step_type, step_order, configuration)
  VALUES 
    (workflow_id, 'trigger', 1, '{"type": "message_received"}'),
    (workflow_id, 'condition', 2, '{"type": "intent_detection", "intents": ["human_agent", "speak_to_human", "escalate", "agent", "representative"]}'),
    (workflow_id, 'action', 3, '{"type": "escalate_to_human", "message": "I understand you''d like to speak with a human agent. Let me connect you with someone from our team who can help you better."}');
  
  RETURN workflow_id;
END;
$$;