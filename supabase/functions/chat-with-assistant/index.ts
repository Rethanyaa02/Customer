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
    const { message, workspace_id, thread_id, contact_id, email, session_id } = await req.json();

    const openaiApiKey = Deno.env.get('OPENAI_API_KEY');
    if (!openaiApiKey) {
      throw new Error('OpenAI API key not configured');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get workspace assistant
    console.log('Fetching workspace for ID:', workspace_id);
    const { data: workspace, error: workspaceError } = await supabase
      .from('workspaces')
      .select('assistant_id, vector_store_id')
      .eq('id', workspace_id)
      .single();

    console.log('Workspace data:', workspace);
    console.log('Workspace error:', workspaceError);

    if (workspaceError || !workspace?.assistant_id) {
      throw new Error('Workspace not found or assistant not initialized');
    }

    // Check if a human agent has already responded in this thread
    if (thread_id) {
      const { data: agentMessages } = await supabase
        .from('contact_interactions')
        .select('id')
        .eq('workspace_id', workspace_id)
        .eq('thread_id', thread_id)
        .eq('status', 'escalated')
        .eq('metadata->>sender', 'agent')
        .limit(1);

      if (agentMessages && agentMessages.length > 0) {
        console.log('Human agent has already responded in this thread, skipping AI assistant');
        
        // Just save the user message without triggering AI
        const { data: userInteraction, error: userError } = await supabase
          .from('contact_interactions')
          .insert({
            workspace_id,
            contact_id: contact_id,
            interaction_type: 'chat',
            content: message,
            thread_id: thread_id,
            status: 'active'
          })
          .select()
          .single();

        if (userError) throw userError;

        return new Response(
          JSON.stringify({ 
            success: true,
            message: 'Message received and will be handled by human agent',
            thread_id: thread_id,
            agent_takeover: true
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Check credits before proceeding
    const creditsResponse = await fetch(`${supabaseUrl}/functions/v1/deduct-credits`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        workspace_id: workspace_id
      }),
    });

    const creditsResult = await creditsResponse.json();
    if (!creditsResult.success) {
      return new Response(
        JSON.stringify({ 
          error: 'Insufficient AI messaging credits. Please upgrade your subscription to continue.',
          credits_remaining: creditsResult.credits_remaining || 0
        }),
        { 
          status: 402, // Payment Required
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    let currentThreadId = thread_id;
    
    // Create thread if needed
    if (!currentThreadId) {
      const threadResponse = await fetch('https://api.openai.com/v1/threads', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${openaiApiKey}`,
          'Content-Type': 'application/json',
          'OpenAI-Beta': 'assistants=v2',
        },
        body: JSON.stringify({}),
      });

      if (!threadResponse.ok) {
        throw new Error(`Failed to create thread: ${await threadResponse.text()}`);
      }

      const thread = await threadResponse.json();
      currentThreadId = thread.id;
    }

    // Add message to thread
    const messageResponse = await fetch(`https://api.openai.com/v1/threads/${currentThreadId}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
        'OpenAI-Beta': 'assistants=v2',
      },
      body: JSON.stringify({
        role: 'user',
        content: message,
      }),
    });

    if (!messageResponse.ok) {
      throw new Error(`Failed to add message: ${await messageResponse.text()}`);
    }

    // Run the assistant with function calls and forced file search
    const runResponse = await fetch(`https://api.openai.com/v1/threads/${currentThreadId}/runs`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
        'OpenAI-Beta': 'assistants=v2',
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
      }),
    });

    if (!runResponse.ok) {
      throw new Error(`Failed to run assistant: ${await runResponse.text()}`);
    }

    const run = await runResponse.json();

    // Poll for completion
    let runStatus = run.status;
    let attempts = 0;
    const maxAttempts = 30;

    while (runStatus === 'queued' || runStatus === 'in_progress') {
      if (attempts >= maxAttempts) {
        throw new Error('Assistant run timed out');
      }

      await new Promise(resolve => setTimeout(resolve, 1000));
      
      const statusResponse = await fetch(`https://api.openai.com/v1/threads/${currentThreadId}/runs/${run.id}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${openaiApiKey}`,
          'OpenAI-Beta': 'assistants=v2',
        },
      });

      if (!statusResponse.ok) {
        throw new Error(`Failed to get run status: ${await statusResponse.text()}`);
      }

      const statusData = await statusResponse.json();
      runStatus = statusData.status;
      attempts++;
    }

    if (runStatus === 'requires_action') {
      // Handle function calls
      const statusResponse = await fetch(`https://api.openai.com/v1/threads/${currentThreadId}/runs/${run.id}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${openaiApiKey}`,
          'OpenAI-Beta': 'assistants=v2',
        },
      });

      const runData = await statusResponse.json();
      const toolCalls = runData.required_action?.submit_tool_outputs?.tool_calls || [];
      
      const toolOutputs = [];
      
      for (const toolCall of toolCalls) {
        if (toolCall.function.name === 'escalate_to_human') {
          const args = JSON.parse(toolCall.function.arguments);
          
          // Call escalation function
          const escalationResponse = await fetch(`${supabaseUrl}/functions/v1/escalate-to-human`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${supabaseKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              thread_id: currentThreadId,
              workspace_id: workspace_id,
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
        }
      }
      
      // Submit tool outputs
      if (toolOutputs.length > 0) {
        await fetch(`https://api.openai.com/v1/threads/${currentThreadId}/runs/${run.id}/submit_tool_outputs`, {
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
          
          const statusResponse = await fetch(`https://api.openai.com/v1/threads/${currentThreadId}/runs/${run.id}`, {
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

    if (runStatus !== 'completed') {
      throw new Error(`Assistant run failed with status: ${runStatus}`);
    }

    // Get the assistant's response
    const messagesResponse = await fetch(`https://api.openai.com/v1/threads/${currentThreadId}/messages`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'OpenAI-Beta': 'assistants=v2',
      },
    });

    if (!messagesResponse.ok) {
      throw new Error(`Failed to get messages: ${await messagesResponse.text()}`);
    }

    const messages = await messagesResponse.json();
    const latestMessage = messages.data[0];

    // Save the interaction to database
    let contactToUse = null;
    
    // If we have contact_id, use it
    if (contact_id) {
      contactToUse = contact_id;
    } else if (email) {
      // Try to find or create contact by email
      const { data: existingContact } = await supabase
        .from('contacts')
        .select('id')
        .eq('workspace_id', workspace_id)
        .eq('email', email)
        .maybeSingle();

      if (existingContact) {
        contactToUse = existingContact.id;
      } else {
        // Create new contact
        const { data: newContact, error: contactError } = await supabase
          .from('contacts')
          .insert({
            workspace_id,
            name: email.split('@')[0], // Use email prefix as name
            email,
            status: 'active'
          })
          .select('id')
          .single();

        if (!contactError && newContact) {
          contactToUse = newContact.id;
        }
      }
    } else if (session_id) {
      // For anonymous users, the contact should already be created by get-user-thread
      // Try to find the contact by thread_id
      const { data: threadData } = await supabase
        .from('user_threads')
        .select('contact_id')
        .eq('workspace_id', workspace_id)
        .eq('thread_id', currentThreadId)
        .maybeSingle();

      if (threadData?.contact_id) {
        contactToUse = threadData.contact_id;
      }
    }

    // Save user message
    const { data: userInteraction, error: userError } = await supabase
      .from('contact_interactions')
      .insert({
        workspace_id,
        contact_id: contactToUse,
        interaction_type: 'chat',
        content: message,
        thread_id: currentThreadId,
        status: 'active'
      })
      .select()
      .single();

    if (userError) throw userError;

    // Save assistant response
    const { data: assistantInteraction, error: assistantError } = await supabase
      .from('contact_interactions')
      .insert({
        workspace_id,
        contact_id: contactToUse,
        interaction_type: 'chat',
        content: latestMessage.content[0].text.value,
        thread_id: currentThreadId,
        status: 'active',
        metadata: { sender: 'assistant' }
      })
      .select()
      .single();

    if (assistantError) throw assistantError;

    // Trigger workflows for the user message
    try {
      await fetch(`${supabaseUrl}/functions/v1/execute-workflow`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          trigger_type: 'message_received',
          context: {
            workspace_id,
            contact_id: contactToUse,
            thread_id: currentThreadId,
            interaction_id: userInteraction.id,
            message: message,
            channel: 'chat',
            metadata: { from: 'chat_widget' }
          }
        }),
      });
    } catch (workflowError) {
      console.error('Error triggering workflows:', workflowError);
      // Don't throw - workflow errors shouldn't break the chat
    }

    // Update or create user_threads mapping
    if (contactToUse) {
      await supabase
        .from('user_threads')
        .upsert({
          workspace_id,
          contact_id: contactToUse,
          thread_id: currentThreadId,
          is_anonymous: false
        }, {
          onConflict: 'workspace_id,contact_id'
        });
    } else if (session_id) {
      // For anonymous users
      await supabase
        .from('user_threads')
        .upsert({
          workspace_id,
          thread_id: currentThreadId,
          session_id,
          is_anonymous: true
        }, {
          onConflict: 'workspace_id,session_id'
        });
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        response: latestMessage.content[0].text.value,
        thread_id: currentThreadId
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in chat-with-assistant function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});