import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);

async function searchVectorStore(vectorStoreId: string, query: string, openaiApiKey: string) {
  const response = await fetch(`https://api.openai.com/v1/vector_stores/${vectorStoreId}/files`, {
    headers: {
      'Authorization': `Bearer ${openaiApiKey}`,
      'Content-Type': 'application/json'
    }
  });

  if (!response.ok) {
    throw new Error(`Vector store search failed: ${response.statusText}`);
  }

  const data = await response.json();
  // For now, we'll return a basic context. In a real implementation, 
  // you'd want to implement actual vector search functionality
  return "Based on our knowledge base, here are some relevant details to help answer your question.";
}

async function generateEmailReply(emailContent: string, context: string, openaiApiKey: string) {
  const prompt = `You are a helpful customer support agent. Based on the customer's email and the context from our knowledge base, draft a professional and helpful email reply.

Customer's email:
${emailContent}

Relevant context from knowledge base:
${context}

Please draft a professional email response that:
1. Addresses the customer's concerns
2. Uses the provided context to give helpful information
3. Is polite and professional
4. Signs off as "Support Team"

Do not include any email headers, subject lines, or formatting - just the email body content.`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${openaiApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: 'You are a professional customer support agent.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 1000
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API failed: ${response.statusText}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response('Method not allowed', { 
      status: 405, 
      headers: corsHeaders 
    });
  }

  try {
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY');

    if (!openaiApiKey) {
      throw new Error('OPENAI_API_KEY not configured');
    }

    // Get all workspaces with auto-reply enabled
    const { data: emailConfigs, error: configError } = await supabase
      .from('workspace_imap_smtp_configs')
      .select(`
        workspace_id,
        auto_reply_enabled,
        auto_reply_delay_minutes,
        workspaces!inner(vector_store_id)
      `)
      .eq('auto_reply_enabled', true);

    if (configError) {
      throw new Error(`Failed to fetch email configs: ${configError.message}`);
    }

    console.log(`Found ${emailConfigs?.length || 0} workspaces with auto-reply enabled`);

    for (const config of emailConfigs || []) {
      try {
        // Find interactions that need auto-replies
        const { data: interactions, error: interactionError } = await supabase
          .from('contact_interactions')
          .select(`
            id,
            contact_id,
            subject,
            content,
            metadata,
            contacts!inner(email, name)
          `)
          .eq('workspace_id', config.workspace_id)
          .eq('interaction_type', 'email')
          .eq('status', 'active')
          .lt('created_at', new Date(Date.now() - config.auto_reply_delay_minutes * 60 * 1000).toISOString());

        if (interactionError) {
          console.error(`Failed to fetch interactions for workspace ${config.workspace_id}:`, interactionError);
          continue;
        }

        for (const interaction of interactions || []) {
          try {
            // Check if this interaction needs auto-reply using our database function
            const { data: needsReply, error: needsReplyError } = await supabase
              .rpc('needs_auto_reply', {
                interaction_id: interaction.id,
                delay_minutes: config.auto_reply_delay_minutes
              });

            if (needsReplyError || !needsReply) {
              continue;
            }

            console.log(`Processing auto-reply for interaction ${interaction.id}`);

            // Get vector store context if available
            let context = "General customer support information";
            if (config.workspaces?.vector_store_id) {
              try {
                context = await searchVectorStore(
                  config.workspaces.vector_store_id,
                  interaction.content || '',
                  openaiApiKey
                );
              } catch (error) {
                console.warn(`Vector store search failed:`, error);
              }
            }

            // Generate email reply
            const replyContent = await generateEmailReply(
              interaction.content || '',
              context,
              openaiApiKey
            );

            // Get SMTP sending configuration
            const { data: smtpConfig, error: smtpError } = await supabase
              .from('workspace_imap_smtp_configs')
              .select('*')
              .eq('workspace_id', config.workspace_id)
              .single();

            if (smtpError || !smtpConfig) {
              console.warn(`No SMTP config found for workspace ${config.workspace_id}`);
              continue;
            }

            // Prepare subject
            const originalSubject = interaction.subject || 'Your Support Request';
            const subject = originalSubject.startsWith('RE:') 
              ? originalSubject 
              : `RE: ${originalSubject}`;

            // Send email via SMTP function
            const { data: emailResult, error: emailError } = await supabase.functions.invoke('send-smtp-email', {
              body: {
                workspace_id: config.workspace_id,
                contact_id: interaction.contact_id,
                reply_content: replyContent,
                original_subject: interaction.subject,
                to_email: interaction.contacts.email,
                to_name: interaction.contacts.name
              }
            });

            if (emailError) {
              console.error(`Failed to send auto-reply email:`, emailError);
              continue;
            }

            console.log('Auto-reply email sent successfully via SMTP');

            // Log the auto-reply as an interaction
            await supabase
              .from('contact_interactions')
              .insert({
                workspace_id: config.workspace_id,
                contact_id: interaction.contact_id,
                interaction_type: 'email',
                subject: subject,
                content: replyContent,
                status: 'resolved',
                metadata: {
                  sender: 'agent',
                  reply_to: interaction.contacts.email,
                  sent_from: smtpConfig.sender_email,
                  sent_via: 'smtp',
                  auto_reply: true,
                  original_interaction_id: interaction.id
                }
              });

            // Mark original interaction as resolved
            await supabase
              .from('contact_interactions')
              .update({ status: 'resolved' })
              .eq('id', interaction.id);

            console.log(`Auto-reply sent successfully for interaction ${interaction.id}`);

          } catch (error) {
            console.error(`Failed to process auto-reply for interaction ${interaction.id}:`, error);
          }
        }
      } catch (error) {
        console.error(`Failed to process workspace ${config.workspace_id}:`, error);
      }
    }

    return new Response(JSON.stringify({ 
      success: true,
      message: 'Auto-replies processed successfully'
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Error in process-email-auto-replies:', error);
    return new Response(JSON.stringify({ 
      error: 'Internal server error',
      details: error.message 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});