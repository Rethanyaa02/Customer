-- Add DELETE policy for workflows table
CREATE POLICY "Users can delete workflows in their workspace" 
ON public.workflows 
FOR DELETE 
USING (
  EXISTS (
    SELECT 1 FROM workspace_members
    WHERE workspace_members.workspace_id = workflows.workspace_id 
    AND workspace_members.user_id = auth.uid() 
    AND workspace_members.role = ANY (ARRAY['admin'::workspace_role, 'agent'::workspace_role])
  )
);