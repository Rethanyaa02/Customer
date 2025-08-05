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
    const formData = await req.formData();
    const file = formData.get('file') as File;
    const workspace_id = formData.get('workspace_id') as string;

    if (!file || !workspace_id) {
      throw new Error('File and workspace_id are required');
    }

    const openaiApiKey = Deno.env.get('OPENAI_API_KEY');
    if (!openaiApiKey) {
      throw new Error('OpenAI API key not configured');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get workspace details
    const { data: workspace, error: workspaceError } = await supabase
      .from('workspaces')
      .select('vector_store_id')
      .eq('id', workspace_id)
      .single();

    if (workspaceError || !workspace?.vector_store_id) {
      throw new Error('Workspace not found or assistant not initialized');
    }

    // Upload file to OpenAI
    const uploadFormData = new FormData();
    uploadFormData.append('file', file);
    uploadFormData.append('purpose', 'assistants');

    const uploadResponse = await fetch('https://api.openai.com/v1/files', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
      },
      body: uploadFormData,
    });

    if (!uploadResponse.ok) {
      throw new Error(`Failed to upload file: ${await uploadResponse.text()}`);
    }

    const uploadedFile = await uploadResponse.json();

    // Add file to vector store
    const vectorStoreResponse = await fetch(`https://api.openai.com/v1/vector_stores/${workspace.vector_store_id}/files`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
        'OpenAI-Beta': 'assistants=v2',
      },
      body: JSON.stringify({
        file_id: uploadedFile.id,
      }),
    });

    if (!vectorStoreResponse.ok) {
      throw new Error(`Failed to add file to vector store: ${await vectorStoreResponse.text()}`);
    }

    // Save document record to database
    const { error: dbError } = await supabase
      .from('knowledge_base_documents')
      .insert({
        workspace_id,
        name: file.name,
        file_type: file.type,
        file_size: file.size,
        openai_file_id: uploadedFile.id,
        status: 'processed',
      });

    if (dbError) {
      console.error('Failed to save document record:', dbError);
    }

    console.log(`Successfully uploaded file ${file.name} for workspace ${workspace_id}`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        file_id: uploadedFile.id,
        name: file.name
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in upload-knowledge-file function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});