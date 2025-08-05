import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const openaiApiKey = Deno.env.get('OPENAI_API_KEY')!;
  
  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  const url = new URL(req.url);

  try {
    if (req.method === 'GET') {
      // Handle webhook verification
      const mode = url.searchParams.get('hub.mode');
      const token = url.searchParams.get('hub.verify_token');
      const challenge = url.searchParams.get('hub.challenge');

      console.log('WhatsApp webhook verification attempt:', { 
        mode, 
        token, 
        challenge: challenge ? 'present' : 'missing',
        url: req.url 
      });

      if (mode === 'subscribe' && token && challenge) {
        // Find workspace with matching verify token
        const { data: config, error } = await supabase
          .from('workspace_whatsapp_configs')
          .select('workspace_id')
          .eq('webhook_verify_token', token)
          .single();

        console.log('Database lookup result:', { error, config });

        if (error || !config) {
          console.error('Invalid verify token:', token, 'Error:', error);
          return new Response('Forbidden', { status: 403 });
        }

        console.log('Webhook verified for workspace:', config.workspace_id);
        return new Response(challenge, { status: 200 });
      }

      console.log('Missing required parameters for verification');
      return new Response('Bad Request', { status: 400 });
    }

    if (req.method === 'POST') {
      // Handle incoming messages
      const body = await req.json();
      console.log('Received WhatsApp webhook:', JSON.stringify(body, null, 2));

      const entry = body.entry?.[0];
      const changes = entry?.changes?.[0];
      const value = changes?.value;
      
      console.log('WhatsApp: Extracted entry:', entry);
      console.log('WhatsApp: Extracted changes:', changes);
      console.log('WhatsApp: Extracted value:', value);
      
      if (!value?.messages?.[0]) {
        console.log('WhatsApp: No messages found in webhook payload, returning OK');
        return new Response('OK', { status: 200 });
      }

      const message = value.messages[0];
      const phoneNumberId = value.metadata?.phone_number_id;
      const fromNumber = message.from;
      const messageText = message.text?.body;

      console.log('WhatsApp: Extracted message details:', {
        phoneNumberId,
        fromNumber,
        messageText,
        messageType: message.type
      });

      if (!phoneNumberId || !messageText) {
        console.log('WhatsApp: Missing phone number ID or message text, returning OK');
        return new Response('OK', { status: 200 });
      }

      // Find workspace configuration for this phone number
      const { data: config, error: configError } = await supabase
        .from('workspace_whatsapp_configs')
        .select('*')
        .eq('phone_number_id', phoneNumberId)
        .single();

      console.log('WhatsApp: Config lookup result:', { config, configError });

      if (configError || !config) {
        console.error('No configuration found for phone number:', phoneNumberId);
        return new Response('OK', { status: 200 });
      }

      // Get workspace details
      const { data: workspace, error: workspaceError } = await supabase
        .from('workspaces')
        .select('assistant_id, vector_store_id')
        .eq('id', config.workspace_id)
        .single();
      
      console.log('WhatsApp: Workspace details:', { workspace, workspaceError });

      if (workspaceError || !workspace?.assistant_id) {
        console.error('No assistant found for workspace:', config.workspace_id);
        return new Response('OK', { status: 200 });
      }

      // Create or get contact first
      let contact;
      const { data: existingContact } = await supabase
        .from('contacts')
        .select('id')
        .eq('workspace_id', config.workspace_id)
        .eq('phone', fromNumber)
        .single();

      if (existingContact) {
        contact = existingContact;
      } else {
        const { data: newContact, error: contactError } = await supabase
          .from('contacts')
          .insert({
            workspace_id: config.workspace_id,
            name: `WhatsApp User ${fromNumber}`,
            phone: fromNumber,
            external_id: fromNumber
          })
          .select('id')
          .single();

        if (contactError) {
          console.error('Error creating contact:', contactError);
          return new Response('OK', { status: 200 });
        }
        contact = newContact;
      }

      // Check if a human agent has already responded in this thread
      let existingThread = null;
      const { data: threadCheck } = await supabase
        .from('user_threads')
        .select('thread_id')
        .eq('workspace_id', config.workspace_id)
        .eq('contact_id', contact.id)
        .single();

      if (threadCheck?.thread_id) {
        const { data: agentMessages } = await supabase
          .from('contact_interactions')
          .select('id')
          .eq('workspace_id', config.workspace_id)
          .eq('thread_id', threadCheck.thread_id)
          .eq('status', 'escalated')
          .eq('metadata->>sender', 'agent')
          .limit(1);

        if (agentMessages && agentMessages.length > 0) {
          console.log('Human agent has already responded in this thread, skipping AI assistant');
          
          // Just store the user message without triggering AI
          await supabase
            .from('contact_interactions')
            .insert({
              workspace_id: config.workspace_id,
              contact_id: contact.id,
              interaction_type: 'whatsapp',
              content: messageText,
              thread_id: threadCheck.thread_id,
              metadata: { from: fromNumber, message_id: message.id }
            });

          return new Response('OK', { status: 200 });
        }
        existingThread = threadCheck.thread_id;
      }

      // Check credits before proceeding
      const creditsResponse = await fetch(`${supabaseUrl}/functions/v1/deduct-credits`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseServiceKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          workspace_id: config.workspace_id
        }),
      });

      const creditsResult = await creditsResponse.json();
      if (!creditsResult.success) {
        console.log('Insufficient credits for workspace:', config.workspace_id);
        
        // Send a message to user about insufficient credits
        const noCreditsMessage = "We've temporarily paused automatic responses due to insufficient AI messaging credits. Please contact our support team or ask the workspace owner to upgrade the subscription.";
        
        await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${config.access_token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: fromNumber,
            text: { body: noCreditsMessage }
          })
        });

        return new Response('OK', { status: 200 });
      }


      // Get or create thread (use existingThread if we found one above)
      let threadId;
      if (existingThread) {
        threadId = existingThread;
      } else {
        const { data: threadData } = await supabase
          .from('user_threads')
          .select('thread_id')
          .eq('workspace_id', config.workspace_id)
          .eq('contact_id', contact.id)
          .single();

        if (threadData) {
          threadId = threadData.thread_id;
        } else {
        // Create new thread
        const createThreadResponse = await fetch('https://api.openai.com/v1/threads', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${openaiApiKey}`,
            'Content-Type': 'application/json',
            'OpenAI-Beta': 'assistants=v2'
          }
        });

          const threadData = await createThreadResponse.json();
          threadId = threadData.id;

          await supabase
            .from('user_threads')
            .insert({
              workspace_id: config.workspace_id,
              contact_id: contact.id,
              thread_id: threadId
            });
        }
      }

      // Store the interaction
      console.log('WhatsApp: Storing interaction with data:', {
        workspace_id: config.workspace_id,
        contact_id: contact.id,
        interaction_type: 'whatsapp',
        content: messageText,
        thread_id: threadId,
        metadata: { from: fromNumber, message_id: message.id }
      });

      const { data: interactionData, error: interactionError } = await supabase
        .from('contact_interactions')
        .insert({
          workspace_id: config.workspace_id,
          contact_id: contact.id,
          interaction_type: 'whatsapp',
          content: messageText,
          thread_id: threadId,
          metadata: { from: fromNumber, message_id: message.id }
        })
        .select();

      if (interactionError) {
        console.error('WhatsApp: Error storing interaction:', interactionError);
      } else {
        console.log('WhatsApp: Successfully stored interaction:', interactionData);
      }

      // Add message to thread
      await fetch(`https://api.openai.com/v1/threads/${threadId}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${openaiApiKey}`,
          'Content-Type': 'application/json',
          'OpenAI-Beta': 'assistants=v2'
        },
        body: JSON.stringify({
          role: 'user',
          content: messageText
        })
      });

      console.log('WhatsApp: Running assistant with ID:', workspace.assistant_id);
      console.log('WhatsApp: Message content:', messageText);

      // Run the assistant with function calls and forced file search
      const runResponse = await fetch(`https://api.openai.com/v1/threads/${threadId}/runs`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${openaiApiKey}`,
          'Content-Type': 'application/json',
          'OpenAI-Beta': 'assistants=v2'
        },
        body: JSON.stringify({
          assistant_id: workspace.assistant_id,
          tools: [
            {
              type: "file_search"
            },
            {
              type: "function",
              function: {
                name: "escalate_to_human",
                description: "Escalate the conversation to a human agent when the customer requests human support or when the assistant cannot adequately help",
                parameters: {
                  type: "object",
                  properties: {
                    reason: {
                      type: "string",
                      description: "The reason for escalation"
                    },
                    message: {
                      type: "string",
                      description: "Message to send to the customer about the escalation"
                    }
                  },
                  required: ["reason", "message"]
                }
              }
            }
          ],
          tool_choice: {
            type: "file_search"
          }
        })
      });

      const runData = await runResponse.json();
      console.log('WhatsApp: Run created:', { status: runData.status, id: runData.id });
      const runId = runData.id;

      // Poll for completion
      let runStatus = 'queued';
      while (runStatus === 'queued' || runStatus === 'in_progress') {
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        const statusResponse = await fetch(`https://api.openai.com/v1/threads/${threadId}/runs/${runId}`, {
          headers: {
            'Authorization': `Bearer ${openaiApiKey}`,
            'OpenAI-Beta': 'assistants=v2'
          }
        });
        
        const statusData = await statusResponse.json();
        runStatus = statusData.status;
      }

      if (runStatus === 'requires_action') {
        // Handle function calls
        const statusResponse = await fetch(`https://api.openai.com/v1/threads/${threadId}/runs/${runId}`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${openaiApiKey}`,
            'OpenAI-Beta': 'assistants=v2',
          },
        });

        const runData = await statusResponse.json();
        const toolCalls = runData.required_action?.submit_tool_outputs?.tool_calls || [];
        
        // Check if conversation is already escalated to avoid repeated escalations
        const { data: existingEscalation } = await supabase
          .from('contact_interactions')
          .select('id')
          .eq('workspace_id', config.workspace_id)
          .eq('thread_id', threadId)
          .eq('status', 'escalated')
          .limit(1);

        const toolOutputs = [];
        
        for (const toolCall of toolCalls) {
          if (toolCall.function.name === 'escalate_to_human') {
            const args = JSON.parse(toolCall.function.arguments);
            
            // Only escalate if not already escalated
            if (!existingEscalation || existingEscalation.length === 0) {
              console.log('Escalating conversation for the first time');
              // Call escalation function
              const escalationResponse = await fetch(`${supabaseUrl}/functions/v1/escalate-to-human`, {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${supabaseServiceKey}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  thread_id: threadId,
                  workspace_id: config.workspace_id,
                  escalation_message: args.message
                }),
              });
              
              const escalationResult = await escalationResponse.json();
              
              toolOutputs.push({
                tool_call_id: toolCall.id,
                output: JSON.stringify({
                  success: escalationResult.success,
                  message: escalationResult.message || 'Escalated to human agent'
                })
              });
            } else {
              console.log('Conversation already escalated, skipping');
              toolOutputs.push({
                tool_call_id: toolCall.id,
                output: JSON.stringify({
                  success: true,
                  message: 'This conversation has already been escalated to a human agent.'
                })
              });
            }
          }
        }
        
        // Submit tool outputs
        if (toolOutputs.length > 0) {
          await fetch(`https://api.openai.com/v1/threads/${threadId}/runs/${runId}/submit_tool_outputs`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${openaiApiKey}`,
              'Content-Type': 'application/json',
              'OpenAI-Beta': 'assistants=v2',
            },
            body: JSON.stringify({
              tool_outputs: toolOutputs,
            }),
          });
          
          // Continue polling for completion
          runStatus = 'in_progress';
          while (runStatus === 'queued' || runStatus === 'in_progress') {
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            const statusResponse = await fetch(`https://api.openai.com/v1/threads/${threadId}/runs/${runId}`, {
              method: 'GET',
              headers: {
                'Authorization': `Bearer ${openaiApiKey}`,
                'OpenAI-Beta': 'assistants=v2',
              },
            });

            const statusData = await statusResponse.json();
            runStatus = statusData.status;
          }
        }
      }

      if (runStatus === 'completed') {
        // Get the assistant's response
        const messagesResponse = await fetch(`https://api.openai.com/v1/threads/${threadId}/messages`, {
          headers: {
            'Authorization': `Bearer ${openaiApiKey}`,
            'OpenAI-Beta': 'assistants=v2'
          }
        });

        const messagesData = await messagesResponse.json();
        const assistantMessage = messagesData.data.find((msg: any) => msg.role === 'assistant');
        
        if (assistantMessage?.content?.[0]?.text?.value) {
          let responseText = assistantMessage.content[0].text.value;
          console.log('WhatsApp: Assistant response:', responseText);
          console.log('WhatsApp: Assistant message annotations:', assistantMessage.content[0].text.annotations || []);

          // Remove file search citations like 【8:0†source】
          responseText = responseText.replace(/【\d+:\d+†[^】]*】/g, '');

          // Store assistant response
          console.log('WhatsApp: Storing assistant response with data:', {
            workspace_id: config.workspace_id,
            contact_id: contact.id,
            interaction_type: 'whatsapp',
            content: responseText,
            thread_id: threadId,
            metadata: { sender: 'assistant', type: 'assistant_response', to: fromNumber }
          });

          const { data: responseData, error: responseError } = await supabase
            .from('contact_interactions')
            .insert({
              workspace_id: config.workspace_id,
              contact_id: contact.id,
              interaction_type: 'whatsapp',
              content: responseText,
              thread_id: threadId,
              metadata: { sender: 'assistant', type: 'assistant_response', to: fromNumber }
            })
            .select();

          if (responseError) {
            console.error('WhatsApp: Error storing assistant response:', responseError);
          } else {
            console.log('WhatsApp: Successfully stored assistant response:', responseData);
          }

          // Send response via WhatsApp Business API
          const whatsappResponse = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${config.access_token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: fromNumber,
              text: { body: responseText }
            })
          });

          if (!whatsappResponse.ok) {
            console.error('Failed to send WhatsApp message:', await whatsappResponse.text());
          }
        }
      }

      return new Response('OK', { status: 200 });
    }

    return new Response('Method not allowed', { status: 405 });
  } catch (error) {
    console.error('WhatsApp webhook error:', error);
    return new Response('Internal Server Error', { status: 500, headers: corsHeaders });
  }
});