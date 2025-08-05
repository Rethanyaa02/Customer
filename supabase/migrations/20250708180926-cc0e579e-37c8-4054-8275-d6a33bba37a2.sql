-- Add DELETE policy for contact_interactions table
-- This allows workspace members to delete interactions in their workspace
CREATE POLICY "Users can delete interactions in their workspace" 
ON public.contact_interactions 
FOR DELETE 
USING (is_workspace_member(workspace_id, auth.uid()));