-- Add OpenAI assistant fields to workspaces table
ALTER TABLE public.workspaces 
ADD COLUMN assistant_id TEXT,
ADD COLUMN vector_store_id TEXT;

-- Create knowledge_base_documents table to track uploaded documents
CREATE TABLE public.knowledge_base_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size BIGINT,
  openai_file_id TEXT,
  status TEXT NOT NULL DEFAULT 'processing',
  upload_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on knowledge_base_documents
ALTER TABLE public.knowledge_base_documents ENABLE ROW LEVEL SECURITY;

-- Create policies for knowledge_base_documents
CREATE POLICY "Users can view documents in their workspace" 
ON public.knowledge_base_documents 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.workspace_members 
    WHERE workspace_members.workspace_id = knowledge_base_documents.workspace_id 
    AND workspace_members.user_id = auth.uid()
  )
);

CREATE POLICY "Workspace members can create documents" 
ON public.knowledge_base_documents 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.workspace_members 
    WHERE workspace_members.workspace_id = knowledge_base_documents.workspace_id 
    AND workspace_members.user_id = auth.uid()
  )
);

CREATE POLICY "Workspace members can update documents" 
ON public.knowledge_base_documents 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM public.workspace_members 
    WHERE workspace_members.workspace_id = knowledge_base_documents.workspace_id 
    AND workspace_members.user_id = auth.uid()
  )
);

CREATE POLICY "Workspace members can delete documents" 
ON public.knowledge_base_documents 
FOR DELETE 
USING (
  EXISTS (
    SELECT 1 FROM public.workspace_members 
    WHERE workspace_members.workspace_id = knowledge_base_documents.workspace_id 
    AND workspace_members.user_id = auth.uid()
  )
);

-- Create trigger for automatic timestamp updates on knowledge_base_documents
CREATE TRIGGER update_knowledge_base_documents_updated_at
BEFORE UPDATE ON public.knowledge_base_documents
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();