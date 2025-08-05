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
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Find workspaces without assistants
    const { data: workspaces, error: workspacesError } = await supabase
      .from('workspaces')
      .select('id, name')
      .or('assistant_id.is.null,vector_store_id.is.null');

    if (workspacesError) {
      throw new Error(`Failed to fetch workspaces: ${workspacesError.message}`);
    }

    const results = [];

    for (const workspace of workspaces || []) {
      try {
        // Call initialize-assistant for each workspace
        const { data, error } = await supabase.functions.invoke('initialize-assistant', {
          body: {
            workspace_id: workspace.id,
            workspace_name: workspace.name
          }
        });

        if (error) {
          console.error(`Failed to initialize assistant for workspace ${workspace.id}:`, error);
          results.push({ workspace_id: workspace.id, status: 'error', error: error.message });
        } else {
          console.log(`Successfully initialized assistant for workspace ${workspace.id}`);
          results.push({ workspace_id: workspace.id, status: 'success', data });
        }
      } catch (err) {
        console.error(`Exception initializing workspace ${workspace.id}:`, err);
        results.push({ workspace_id: workspace.id, status: 'error', error: err.message });
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Processed ${workspaces?.length || 0} workspaces`,
        results 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in fix-assistant-init function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});