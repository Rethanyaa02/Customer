-- Create contacts table
CREATE TABLE public.contacts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  external_id TEXT,
  avatar_url TEXT,
  tags TEXT[] DEFAULT '{}',
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(workspace_id, email),
  UNIQUE(workspace_id, external_id)
);

-- Create contact_interactions table to track all user interactions
CREATE TABLE public.contact_interactions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE CASCADE,
  interaction_type TEXT NOT NULL CHECK (interaction_type IN ('chat', 'email', 'phone', 'import', 'update')),
  subject TEXT,
  content TEXT,
  metadata JSONB DEFAULT '{}',
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'resolved', 'closed', 'in-progress')),
  thread_id TEXT, -- OpenAI thread ID for chat interactions
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create user_threads table to map users to their OpenAI threads
CREATE TABLE public.user_threads (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE CASCADE,
  thread_id TEXT NOT NULL,
  is_anonymous BOOLEAN DEFAULT false,
  session_id TEXT, -- For anonymous users
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(workspace_id, contact_id),
  UNIQUE(thread_id)
);

-- Enable RLS
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_threads ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for contacts
CREATE POLICY "Users can view contacts in their workspace" 
ON public.contacts 
FOR SELECT 
USING (public.is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Users can create contacts in their workspace" 
ON public.contacts 
FOR INSERT 
WITH CHECK (public.is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Users can update contacts in their workspace" 
ON public.contacts 
FOR UPDATE 
USING (public.is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Users can delete contacts in their workspace" 
ON public.contacts 
FOR DELETE 
USING (public.is_workspace_member(workspace_id, auth.uid()));

-- Create RLS policies for contact_interactions
CREATE POLICY "Users can view interactions in their workspace" 
ON public.contact_interactions 
FOR SELECT 
USING (public.is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Users can create interactions in their workspace" 
ON public.contact_interactions 
FOR INSERT 
WITH CHECK (public.is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Users can update interactions in their workspace" 
ON public.contact_interactions 
FOR UPDATE 
USING (public.is_workspace_member(workspace_id, auth.uid()));

-- Create RLS policies for user_threads
CREATE POLICY "Users can view threads in their workspace" 
ON public.user_threads 
FOR SELECT 
USING (public.is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Users can create threads in their workspace" 
ON public.user_threads 
FOR INSERT 
WITH CHECK (public.is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Users can update threads in their workspace" 
ON public.user_threads 
FOR UPDATE 
USING (public.is_workspace_member(workspace_id, auth.uid()));

-- Create triggers for updated_at columns
CREATE TRIGGER update_contacts_updated_at
  BEFORE UPDATE ON public.contacts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_contact_interactions_updated_at
  BEFORE UPDATE ON public.contact_interactions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_user_threads_updated_at
  BEFORE UPDATE ON public.user_threads
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add indexes for better performance
CREATE INDEX idx_contacts_workspace_id ON public.contacts(workspace_id);
CREATE INDEX idx_contacts_email ON public.contacts(email);
CREATE INDEX idx_contacts_external_id ON public.contacts(external_id);
CREATE INDEX idx_contact_interactions_workspace_id ON public.contact_interactions(workspace_id);
CREATE INDEX idx_contact_interactions_contact_id ON public.contact_interactions(contact_id);
CREATE INDEX idx_contact_interactions_thread_id ON public.contact_interactions(thread_id);
CREATE INDEX idx_user_threads_workspace_id ON public.user_threads(workspace_id);
CREATE INDEX idx_user_threads_contact_id ON public.user_threads(contact_id);
CREATE INDEX idx_user_threads_thread_id ON public.user_threads(thread_id);