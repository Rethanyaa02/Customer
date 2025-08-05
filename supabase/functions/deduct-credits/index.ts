import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';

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
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { workspace_id } = await req.json();

    console.log('Checking and deducting credits for workspace:', workspace_id);

    // Get current workspace credits
    const { data: workspace, error: workspaceError } = await supabase
      .from('workspaces')
      .select('credits')
      .eq('id', workspace_id)
      .single();

    if (workspaceError || !workspace) {
      throw new Error('Workspace not found');
    }

    const currentCredits = workspace.credits || 0;
    
    // Check if workspace has enough credits
    if (currentCredits <= 0) {
      console.log('Insufficient credits for workspace:', workspace_id);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Insufficient credits',
          credits_remaining: currentCredits
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Deduct 1 credit
    const newCredits = currentCredits - 1;
    const { error: updateError } = await supabase
      .from('workspaces')
      .update({ credits: newCredits })
      .eq('id', workspace_id);

    if (updateError) {
      throw updateError;
    }

    console.log(`Credits deducted successfully. Remaining: ${newCredits}`);

    return new Response(
      JSON.stringify({ 
        success: true,
        credits_remaining: newCredits
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in deduct-credits function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});