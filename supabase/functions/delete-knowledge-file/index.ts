import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { document_id, workspace_id } = await req.json();

    const openaiApiKey = Deno.env.get('OPENAI_API_KEY');
    if (!openaiApiKey) {
      throw new Error('OpenAI API key not configured');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get document and workspace details
    const { data: document, error: docError } = await supabase
      .from('knowledge_base_documents')
      .select('openai_file_id')
      .eq('id', document_id)
      .eq('workspace_id', workspace_id)
      .single();

    if (docError || !document) {
      throw new Error('Document not found');
    }

    // Get workspace vector store
    const { data: workspace, error: workspaceError } = await supabase
      .from('workspaces')
      .select('vector_store_id')
      .eq('id', workspace_id)
      .single();

    if (workspaceError || !workspace?.vector_store_id) {
      throw new Error('Workspace not found');
    }

    // Remove file from vector store
    const vectorStoreResponse = await fetch(`https://api.openai.com/v1/vector_stores/${workspace.vector_store_id}/files/${document.openai_file_id}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'OpenAI-Beta': 'assistants=v2',
      },
    });

    if (!vectorStoreResponse.ok) {
      console.error('Failed to remove file from vector store:', await vectorStoreResponse.text());
    }

    // Delete file from OpenAI
    const deleteResponse = await fetch(`https://api.openai.com/v1/files/${document.openai_file_id}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
      },
    });

    if (!deleteResponse.ok) {
      console.error('Failed to delete file from OpenAI:', await deleteResponse.text());
    }

    // Delete document record from database
    const { error: dbError } = await supabase
      .from('knowledge_base_documents')
      .delete()
      .eq('id', document_id)
      .eq('workspace_id', workspace_id);

    if (dbError) {
      throw new Error(`Failed to delete document record: ${dbError.message}`);
    }

    console.log(`Successfully deleted document ${document_id} from workspace ${workspace_id}`);

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in delete-knowledge-file function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});