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
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { thread_id, workspace_id, message, interaction_type } = await req.json();

    console.log('Sending human reply:', { thread_id, workspace_id, interaction_type });

    // Get the contact for this thread
    const { data: threadData, error: threadError } = await supabase
      .from('user_threads')
      .select('contact_id')
      .eq('workspace_id', workspace_id)
      .eq('thread_id', thread_id)
      .single();

    if (threadError || !threadData) {
      throw new Error('Thread not found');
    }

    // Save the human agent message
    const { data: savedMessage, error: messageError } = await supabase
      .from('contact_interactions')
      .insert({
        workspace_id,
        contact_id: threadData.contact_id,
        thread_id,
        interaction_type,
        content: message,
        status: 'escalated',
        metadata: { 
          sender: 'agent',
          sent_at: new Date().toISOString()
        }
      })
      .select();

    if (messageError) {
      console.error('Error saving human message:', messageError);
      throw messageError;
    } else {
      console.log('Successfully saved human message:', savedMessage);
    }

    // If this is a chat conversation, add the message to the OpenAI thread
    if (interaction_type === 'chat') {
      const messageResponse = await fetch(`https://api.openai.com/v1/threads/${thread_id}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${openaiApiKey}`,
          'Content-Type': 'application/json',
          'OpenAI-Beta': 'assistants=v2',
        },
        body: JSON.stringify({
          role: 'assistant',
          content: message,
        }),
      });

      if (!messageResponse.ok) {
        console.error('Failed to add message to OpenAI thread:', await messageResponse.text());
      }
    }

    // If this is a WhatsApp conversation, send via WhatsApp API
    if (interaction_type === 'whatsapp') {
      // Get WhatsApp config for this workspace
      const { data: whatsappConfig, error: configError } = await supabase
        .from('workspace_whatsapp_configs')
        .select('*')
        .eq('workspace_id', workspace_id)
        .single();

      if (!configError && whatsappConfig) {
        // Get the contact's phone number
        const { data: contact, error: contactError } = await supabase
          .from('contacts')
          .select('phone')
          .eq('id', threadData.contact_id)
          .single();

        if (!contactError && contact?.phone) {
          console.log('Sending WhatsApp message to:', contact.phone);
          const whatsappResponse = await fetch(`https://graph.facebook.com/v21.0/${whatsappConfig.phone_number_id}/messages`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${whatsappConfig.access_token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: contact.phone,
              text: { body: message }
            })
          });

          if (!whatsappResponse.ok) {
            console.error('Failed to send WhatsApp message:', await whatsappResponse.text());
          } else {
            console.log('Successfully sent WhatsApp message');
          }
        } else {
          console.error('Contact phone not found:', contactError);
        }
      } else {
        console.error('WhatsApp config not found:', configError);
      }
    }

    console.log('Successfully sent human reply');

    return new Response(
      JSON.stringify({ 
        success: true,
        message: 'Reply sent successfully'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in send-human-reply function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});