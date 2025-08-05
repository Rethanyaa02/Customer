-- Drop ALL existing policies on workspace_members
DROP POLICY IF EXISTS "Users can view workspace members of their workspaces" ON public.workspace_members;
DROP POLICY IF EXISTS "Users can join workspace when invited" ON public.workspace_members;
DROP POLICY IF EXISTS "Workspace admins can manage members" ON public.workspace_members;

-- Drop problematic workspaces policy
DROP POLICY IF EXISTS "Users can view workspaces they belong to" ON public.workspaces;

-- Create security definer function to check workspace membership
CREATE OR REPLACE FUNCTION public.is_workspace_member(workspace_id_param UUID, user_id_param UUID)
RETURNS BOOLEAN
LANGUAGE SQL
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = workspace_id_param 
    AND user_id = user_id_param
  );
$$;

-- Create security definer function to check if user is workspace admin
CREATE OR REPLACE FUNCTION public.is_workspace_admin(workspace_id_param UUID, user_id_param UUID)
RETURNS BOOLEAN
LANGUAGE SQL
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = workspace_id_param 
    AND user_id = user_id_param 
    AND role = 'admin'
  );
$$;

-- Create new policies using security definer functions
CREATE POLICY "Users can view workspace members of their workspaces" 
ON public.workspace_members 
FOR SELECT 
USING (public.is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Users can join workspace when invited" 
ON public.workspace_members 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Workspace admins can manage members" 
ON public.workspace_members 
FOR ALL
USING (public.is_workspace_admin(workspace_id, auth.uid()));

-- Fix the workspaces policy 
CREATE POLICY "Users can view workspaces they belong to" 
ON public.workspaces 
FOR SELECT 
USING (public.is_workspace_member(id, auth.uid()));