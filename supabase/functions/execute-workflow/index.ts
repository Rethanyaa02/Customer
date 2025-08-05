import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface WorkflowContext {
  workspace_id: string;
  contact_id?: string;
  thread_id?: string;
  interaction_id?: string;
  message?: string;
  channel?: string;
  metadata?: any;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { trigger_type, context } = await req.json() as {
      trigger_type: string;
      context: WorkflowContext;
    };

    console.log('Executing workflows for trigger:', trigger_type, 'Context:', context);

    // Find active workflows with matching triggers
    const { data: workflows, error: workflowsError } = await supabase
      .from('workflows')
      .select(`
        id,
        name,
        workspace_id,
        workflow_steps (
          id,
          step_type,
          step_order,
          configuration
        )
      `)
      .eq('workspace_id', context.workspace_id)
      .eq('is_active', true)
      .order('created_at', { ascending: true });

    if (workflowsError) throw workflowsError;

    const results = [];

    for (const workflow of workflows || []) {
      try {
        // Check if workflow has matching trigger
        const triggerStep = workflow.workflow_steps?.find(
          step => step.step_type === 'trigger' && 
                  step.configuration?.type === 'message_received'
        );

        if (!triggerStep) continue;

        console.log(`Executing workflow: ${workflow.name}`);

        // Create workflow execution record
        const { data: execution, error: executionError } = await supabase
          .from('workflow_executions')
          .insert({
            workflow_id: workflow.id,
            contact_interaction_id: context.interaction_id,
            status: 'running',
            result: { context, started_at: new Date().toISOString() }
          })
          .select()
          .single();

        if (executionError) throw executionError;

        // Execute workflow steps in order
        const steps = workflow.workflow_steps
          ?.sort((a, b) => a.step_order - b.step_order) || [];

        let stepResults = [];
        let shouldContinue = true;
        let workflowContext = { ...context };

        for (const step of steps) {
          if (!shouldContinue) break;

          const stepResult = await executeStep(supabase, step, workflowContext);
          stepResults.push(stepResult);

          if (!stepResult.success) {
            console.error(`Step ${step.step_type} failed:`, stepResult.error);
            shouldContinue = false;
            break;
          }

          // Update context with step results
          if (stepResult.context) {
            workflowContext = { ...workflowContext, ...stepResult.context };
          }

          // For conditions, check if they passed
          if (step.configuration?.type === 'condition' && !stepResult.conditionMet) {
            console.log(`Condition ${step.step_type} not met, stopping workflow`);
            shouldContinue = false;
            break;
          }
        }

        // Update execution result
        await supabase
          .from('workflow_executions')
          .update({
            status: shouldContinue ? 'completed' : 'failed',
            completed_at: new Date().toISOString(),
            result: {
              context: workflowContext,
              steps: stepResults,
              completed: shouldContinue
            }
          })
          .eq('id', execution.id);

        results.push({
          workflow_id: workflow.id,
          workflow_name: workflow.name,
          execution_id: execution.id,
          success: shouldContinue,
          steps_executed: stepResults.length
        });

      } catch (error) {
        console.error(`Error executing workflow ${workflow.name}:`, error);
        results.push({
          workflow_id: workflow.id,
          workflow_name: workflow.name,
          success: false,
          error: error.message
        });
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        trigger_type,
        workflows_executed: results.length,
        results
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in execute-workflow function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});

async function executeStep(supabase: any, step: any, context: WorkflowContext): Promise<any> {
  const { step_type, configuration } = step;

  console.log(`Executing step: ${step_type}`, configuration);

  try {
    switch (step_type) {
      case 'intent_detection':
        return await executeIntentDetection(step, context);
      
      case 'contact_exists':
        return await executeContactExists(supabase, step, context);
      
      case 'collect_contact_info':
        return await executeCollectContactInfo(supabase, step, context);
      
      case 'update_contact':
        return await executeUpdateContact(supabase, step, context);
      
      case 'send_message':
        return await executeSendMessage(supabase, step, context);
      
      case 'tag_contact':
        return await executeTagContact(supabase, step, context);
      
      case 'escalate_to_human':
        return await executeEscalateToHuman(supabase, step, context);
      
      case 'channel_type':
        return await executeChannelType(step, context);

      default:
        return {
          success: true,
          message: `Step type ${step_type} executed (no handler implemented)`,
          data: null
        };
    }
  } catch (error) {
    return {
      success: false,
      error: error.message,
      step_type
    };
  }
}

async function executeIntentDetection(step: any, context: WorkflowContext) {
  const { intents = [] } = step.configuration;
  const message = context.message?.toLowerCase() || '';
  
  // More specific intent detection - require exact phrases or clear intent
  const detected = intents.some((intent: string) => {
    const intentLower = intent.toLowerCase();
    // Check for exact matches or clear phrases that indicate wanting human help
    return message.includes(`speak to ${intentLower}`) ||
           message.includes(`talk to ${intentLower}`) ||
           message.includes(`${intentLower} agent`) ||
           message.includes(`${intentLower} representative`) ||
           message.includes(`escalate to ${intentLower}`) ||
           message === intentLower ||
           (intentLower === 'human' && (
             message.includes('speak to a human') ||
             message.includes('talk to a human') ||
             message.includes('human help') ||
             message.includes('need a human') ||
             message.includes('want a human')
           ));
  });

  return {
    success: true,
    conditionMet: detected,
    data: { detected_intents: intents.filter((intent: string) => {
      const intentLower = intent.toLowerCase();
      return message.includes(`speak to ${intentLower}`) ||
             message.includes(`talk to ${intentLower}`) ||
             message.includes(`${intentLower} agent`) ||
             message.includes(`${intentLower} representative`) ||
             message.includes(`escalate to ${intentLower}`) ||
             message === intentLower ||
             (intentLower === 'human' && (
               message.includes('speak to a human') ||
               message.includes('talk to a human') ||
               message.includes('human help') ||
               message.includes('need a human') ||
               message.includes('want a human')
             ));
    }) }
  };
}

async function executeContactExists(supabase: any, step: any, context: WorkflowContext) {
  if (context.contact_id) {
    return { success: true, conditionMet: true, data: { contact_id: context.contact_id } };
  }

  return { success: true, conditionMet: false, data: null };
}

async function executeCollectContactInfo(supabase: any, step: any, context: WorkflowContext) {
  const { message, collectName, collectEmail, collectPhone } = step.configuration;

  // Send the collection message
  const { error } = await supabase
    .from('contact_interactions')
    .insert({
      workspace_id: context.workspace_id,
      contact_id: context.contact_id,
      thread_id: context.thread_id,
      interaction_type: context.channel || 'chat',
      content: message || "Hi! I'd be happy to help. Could you please provide your name and email address?",
      status: 'active',
      metadata: { 
        sender: 'assistant',
        type: 'workflow_action',
        action: 'collect_contact_info',
        collecting: { name: collectName, email: collectEmail, phone: collectPhone }
      }
    });

  if (error) throw error;

  return {
    success: true,
    data: { message_sent: true, collecting: { name: collectName, email: collectEmail, phone: collectPhone } }
  };
}

async function executeUpdateContact(supabase: any, step: any, context: WorkflowContext) {
  if (!context.contact_id) {
    return { success: false, error: 'No contact ID provided' };
  }

  const updates = step.configuration?.updates || {};
  
  const { error } = await supabase
    .from('contacts')
    .update(updates)
    .eq('id', context.contact_id);

  if (error) throw error;

  return {
    success: true,
    data: { contact_updated: true, updates }
  };
}

async function executeSendMessage(supabase: any, step: any, context: WorkflowContext) {
  const message = step.configuration?.message;
  if (!message) {
    return { success: false, error: 'No message configured' };
  }

  // Check if the conversation is already escalated
  const { data: existingInteraction } = await supabase
    .from('contact_interactions')
    .select('status')
    .eq('workspace_id', context.workspace_id)
    .eq('thread_id', context.thread_id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const conversationStatus = existingInteraction?.status || 'active';

  const { error } = await supabase
    .from('contact_interactions')
    .insert({
      workspace_id: context.workspace_id,
      contact_id: context.contact_id,
      thread_id: context.thread_id,
      interaction_type: context.channel || 'chat',
      content: message,
      status: conversationStatus, // Use the same status as the conversation
      metadata: { 
        sender: 'assistant',
        type: 'workflow_action',
        action: 'send_message'
      }
    });

  if (error) throw error;

  return {
    success: true,
    data: { message_sent: true, content: message }
  };
}

async function executeTagContact(supabase: any, step: any, context: WorkflowContext) {
  if (!context.contact_id) {
    return { success: false, error: 'No contact ID provided' };
  }

  const tags = step.configuration?.tags || [];
  
  // Get existing tags
  const { data: contact, error: fetchError } = await supabase
    .from('contacts')
    .select('tags')
    .eq('id', context.contact_id)
    .single();

  if (fetchError) throw fetchError;

  const existingTags = contact?.tags || [];
  const newTags = [...new Set([...existingTags, ...tags])];

  const { error } = await supabase
    .from('contacts')
    .update({ tags: newTags })
    .eq('id', context.contact_id);

  if (error) throw error;

  return {
    success: true,
    data: { tags_added: tags, total_tags: newTags }
  };
}

async function executeEscalateToHuman(supabase: any, step: any, context: WorkflowContext) {
  // Call the escalate-to-human function
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  
  const response = await fetch(`${supabaseUrl}/functions/v1/escalate-to-human`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${supabaseServiceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      thread_id: context.thread_id,
      workspace_id: context.workspace_id,
      escalation_message: step.configuration?.message || 'This conversation has been escalated to a human agent.'
    }),
  });

  const result = await response.json();

  return {
    success: true,
    data: { escalated: true, result }
  };
}

async function executeChannelType(step: any, context: WorkflowContext) {
  const expectedChannel = step.configuration?.channel;
  const actualChannel = context.channel;
  
  const matches = expectedChannel === actualChannel;

  return {
    success: true,
    conditionMet: matches,
    data: { expected: expectedChannel, actual: actualChannel, matches }
  };
}