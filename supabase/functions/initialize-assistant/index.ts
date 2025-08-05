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
    const { workspace_id, workspace_name } = await req.json();
    
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY');
    if (!openaiApiKey) {
      throw new Error('OpenAI API key not configured');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Create vector store
    const vectorStoreResponse = await fetch('https://api.openai.com/v1/vector_stores', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
        'OpenAI-Beta': 'assistants=v2',
      },
      body: JSON.stringify({
        name: `${workspace_name} Knowledge Base`,
      }),
    });

    if (!vectorStoreResponse.ok) {
      throw new Error(`Failed to create vector store: ${await vectorStoreResponse.text()}`);
    }

    const vectorStore = await vectorStoreResponse.json();

    // Create assistant
    const assistantResponse = await fetch('https://api.openai.com/v1/assistants', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
        'OpenAI-Beta': 'assistants=v2',
      },
      body: JSON.stringify({
        name: `${workspace_name} Support Assistant`,
        instructions: `You are a helpful customer support assistant for ${workspace_name}. Use the knowledge base to answer questions accurately and professionally. If you don't find relevant information in the knowledge base, politely explain that you don't have that specific information available.`,
        model: 'gpt-4o-mini',
        tools: [{ type: 'file_search' }],
        tool_resources: {
          file_search: {
            vector_store_ids: [vectorStore.id]
          }
        }
      }),
    });

    if (!assistantResponse.ok) {
      throw new Error(`Failed to create assistant: ${await assistantResponse.text()}`);
    }

    const assistant = await assistantResponse.json();

    // Update workspace with assistant and vector store IDs
    const { error } = await supabase
      .from('workspaces')
      .update({
        assistant_id: assistant.id,
        vector_store_id: vectorStore.id,
      })
      .eq('id', workspace_id);

    if (error) {
      throw new Error(`Failed to update workspace: ${error.message}`);
    }

    console.log(`Successfully initialized assistant for workspace ${workspace_id}`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        assistant_id: assistant.id,
        vector_store_id: vectorStore.id 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in initialize-assistant function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});