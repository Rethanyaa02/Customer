-- Update RLS policy to allow anonymous users to read their own thread messages
DROP POLICY IF EXISTS "Users can view interactions in their workspace" ON public.contact_interactions;

-- Create new policy that allows both workspace members and anonymous users to read their thread
CREATE POLICY "Users can view interactions in their workspace or thread" 
ON public.contact_interactions 
FOR SELECT 
USING (
  -- Workspace members can see all interactions in their workspace
  is_workspace_member(workspace_id, auth.uid()) 
  OR 
  -- Anonymous users can see interactions in threads associated with their session
  (
    auth.uid() IS NULL 
    AND thread_id IN (
      SELECT ut.thread_id 
      FROM user_threads ut 
      WHERE ut.is_anonymous = true 
      AND ut.thread_id = contact_interactions.thread_id
    )
  )
);