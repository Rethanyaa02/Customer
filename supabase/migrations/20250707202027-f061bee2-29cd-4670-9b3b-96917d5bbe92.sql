-- Create workspace_invitations table for pending invitations
CREATE TABLE public.workspace_invitations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role workspace_role NOT NULL DEFAULT 'agent',
  invited_by UUID NOT NULL,
  invited_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + interval '7 days'),
  accepted_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  UNIQUE(workspace_id, email)
);

-- Enable RLS
ALTER TABLE public.workspace_invitations ENABLE ROW LEVEL SECURITY;

-- Create policies for workspace_invitations
CREATE POLICY "Users can view invitations for their workspace"
ON public.workspace_invitations
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM workspace_members
    WHERE workspace_members.workspace_id = workspace_invitations.workspace_id 
    AND workspace_members.user_id = auth.uid()
  )
);

CREATE POLICY "Users can create invitations for their workspace"
ON public.workspace_invitations
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM workspace_members
    WHERE workspace_members.workspace_id = workspace_invitations.workspace_id 
    AND workspace_members.user_id = auth.uid() 
    AND workspace_members.role = ANY (ARRAY['admin'::workspace_role, 'agent'::workspace_role])
  )
);

CREATE POLICY "Users can delete invitations from their workspace"
ON public.workspace_invitations
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM workspace_members
    WHERE workspace_members.workspace_id = workspace_invitations.workspace_id 
    AND workspace_members.user_id = auth.uid() 
    AND workspace_members.role = ANY (ARRAY['admin'::workspace_role, 'agent'::workspace_role])
  )
);

-- Add trigger for updated_at
CREATE TRIGGER update_workspace_invitations_updated_at
BEFORE UPDATE ON public.workspace_invitations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();