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

    const { thread_id, workspace_id, escalation_message } = await req.json();

    console.log('Escalating conversation:', { thread_id, workspace_id });

    // Update all interactions in this thread to escalated status
    // First, get existing interactions to preserve their metadata
    const { data: existingInteractions } = await supabase
      .from('contact_interactions')
      .select('id, metadata')
      .eq('workspace_id', workspace_id)
      .eq('thread_id', thread_id);

    // Update each interaction individually to preserve existing metadata
    for (const interaction of existingInteractions || []) {
      const existingMetadata = interaction.metadata || {};
      const updatedMetadata = {
        ...existingMetadata,
        escalated_at: new Date().toISOString(),
        escalation_reason: 'customer_requested_human'
      };

      await supabase
        .from('contact_interactions')
        .update({ 
          status: 'escalated',
          updated_at: new Date().toISOString(),
          metadata: updatedMetadata
        })
        .eq('id', interaction.id);
    }

    // Get contact_id from thread to maintain conversation consistency
    const { data: threadData } = await supabase
      .from('user_threads')
      .select('contact_id')
      .eq('thread_id', thread_id)
      .eq('workspace_id', workspace_id)
      .single();

    // Send escalation message to the thread
    if (escalation_message) {
      const { error: messageError } = await supabase
        .from('contact_interactions')
        .insert({
          workspace_id,
          thread_id,
          contact_id: threadData?.contact_id,
          interaction_type: 'chat',
          content: escalation_message,
          status: 'escalated',
          metadata: { 
            sender: 'system',
            type: 'escalation_notice'
          }
        });

      if (messageError) {
        console.error('Error sending escalation message:', messageError);
      }
    }

    console.log('Successfully escalated conversation');

    return new Response(
      JSON.stringify({ 
        success: true,
        message: 'Conversation has been escalated to a human agent'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in escalate-to-human function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});