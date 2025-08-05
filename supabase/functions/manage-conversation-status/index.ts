import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  console.log('Function called with method:', req.method);

  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    console.log('Starting function execution...');
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    const body = await req.json();
    console.log('Request body:', JSON.stringify(body));
    
    const { action, conversation_id, interaction_type, workspace_id } = body;

    if (action === 'manual_close' || action === 'manual_reopen') {
      console.log('Processing manual action:', action, 'for conversation:', conversation_id);
      
      // Handle manual close/reopen
      const newStatus = action === 'manual_close' ? 'closed' : 'active';
      
      // Check if conversation_id is a thread_id (starts with 'thread_') or an actual interaction id
      if (conversation_id.startsWith('thread_')) {
        console.log('Updating thread interactions for thread_id:', conversation_id);
        
        // Update all interactions in this thread
        const { data, error } = await supabase
          .from('contact_interactions')
          .update({ status: newStatus, updated_at: new Date().toISOString() })
          .eq('workspace_id', workspace_id)
          .eq('thread_id', conversation_id);

        if (error) {
          console.error('Error updating thread interactions:', error);
          throw error;
        }
        
        console.log('Successfully updated thread interactions:', data);
      } else {
        console.log('Updating specific interaction for id:', conversation_id);
        
        // Update specific interaction by id
        const { data, error } = await supabase
          .from('contact_interactions')
          .update({ status: newStatus, updated_at: new Date().toISOString() })
          .eq('workspace_id', workspace_id)
          .eq('id', conversation_id);

        if (error) {
          console.error('Error updating specific interaction:', error);
          throw error;
        }
        
        console.log('Successfully updated specific interaction:', data);
      }

      console.log('Manual action completed successfully');
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'auto_close_check') {
      // Get auto-close settings
      const { data: settings, error: settingsError } = await supabase
        .from('conversation_auto_close_settings')
        .select('*')
        .eq('workspace_id', workspace_id);

      if (settingsError) throw settingsError;

      const settingsMap = new Map(settings?.map(s => [s.channel_type, s]) || []);

      // Check each channel type for conversations that should be auto-closed
      for (const [channelType, setting] of settingsMap) {
        if (!setting.auto_close_enabled) continue;

        const durationMs = setting.auto_close_duration * 60 * 1000; // convert minutes to milliseconds
        const cutoffTime = new Date(Date.now() - durationMs);

        let query = supabase
          .from('contact_interactions')
          .select('id, thread_id, contact_id, created_at, metadata')
          .eq('workspace_id', workspace_id)
          .eq('interaction_type', channelType)
          .eq('status', 'active')
          .lt('created_at', cutoffTime.toISOString());

        const { data: conversations, error: conversationsError } = await query;
        if (conversationsError) throw conversationsError;

        // Group by thread_id or contact_id to find the last message in each conversation
        const conversationGroups = new Map();
        
        conversations?.forEach(conv => {
          const key = conv.thread_id || conv.contact_id || conv.id;
          if (!conversationGroups.has(key) || 
              new Date(conv.created_at) > new Date(conversationGroups.get(key).created_at)) {
            conversationGroups.set(key, conv);
          }
        });

        // Check if the last message was from assistant/agent for each conversation
        for (const [_, lastInteraction] of conversationGroups) {
          const isFromAssistant = lastInteraction.metadata && 
                                 (lastInteraction.metadata as any).sender === 'assistant';
          
          // Only auto-close if the last message was from our system
          if (isFromAssistant) {
            const { error: updateError } = await supabase
              .from('contact_interactions')
              .update({ status: 'closed', updated_at: new Date().toISOString() })
              .eq('thread_id', lastInteraction.thread_id)
              .eq('workspace_id', workspace_id);

            if (updateError) {
              console.error('Error auto-closing conversation:', updateError);
            }
          }
        }
      }

      return new Response(JSON.stringify({ success: true }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    console.log('Invalid action provided:', action);
    return new Response(JSON.stringify({ error: 'Invalid action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error managing conversation status:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      name: error.name
    });
    return new Response(JSON.stringify({ 
      error: error.message,
      details: error.toString()
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});