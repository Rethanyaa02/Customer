import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';

const openAIApiKey = Deno.env.get('OPENAI_API_KEY');
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface AIAgentConfig {
  tone: 'professional' | 'friendly' | 'playful' | 'empathetic' | 'custom';
  customTone?: string;
  answerLength: 'concise' | 'standard' | 'thorough';
  guidanceCards: Array<{
    id: string;
    title: string;
    content: string;
    enabled: boolean;
  }>;
  triggers: Array<{
    id: string;
    title: string;
    rule: string;
    guidance: string;
    enabled: boolean;
  }>;
}

function generateCustomPromptAddition(config: AIAgentConfig): string {
  let customPrompt = '';
  
  // Tone customization
  const toneMap = {
    professional: 'Maintain a professional, courteous tone in all interactions.',
    friendly: 'Use a warm, friendly tone that feels approachable and welcoming.',
    playful: 'Be engaging and playful while remaining helpful and appropriate.',
    empathetic: 'Show understanding and empathy in your responses, especially when customers express frustration.',
    custom: config.customTone || ''
  };
  
  if (config.tone && toneMap[config.tone]) {
    customPrompt += `\n\nTONE: ${toneMap[config.tone]}`;
  }
  
  // Answer length
  const lengthMap = {
    concise: 'Keep your replies under 50 words unless the customer specifically asks for more detail.',
    standard: 'Aim for 50-150 words in your responses, providing sufficient detail without being overly verbose.',
    thorough: 'Provide comprehensive answers with full detail as needed. Don\'t limit response length when thoroughness helps the customer.'
  };
  
  if (config.answerLength && lengthMap[config.answerLength]) {
    customPrompt += `\n\nRESPONSE LENGTH: ${lengthMap[config.answerLength]}`;
  }
  
  // Enabled guidance cards
  const enabledGuidance = config.guidanceCards?.filter(card => card.enabled) || [];
  if (enabledGuidance.length > 0) {
    customPrompt += '\n\nCOMMUNICATION GUIDELINES:';
    enabledGuidance.forEach(card => {
      customPrompt += `\n- ${card.title}: ${card.content}`;
    });
  }
  
  // Enabled triggers
  const enabledTriggers = config.triggers?.filter(trigger => trigger.enabled) || [];
  if (enabledTriggers.length > 0) {
    customPrompt += '\n\nCLARIFICATION RULES:';
    enabledTriggers.forEach(trigger => {
      customPrompt += `\n- ${trigger.title}: When ${trigger.rule}, ${trigger.guidance}`;
    });
  }
  
  return customPrompt;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { workspace_id } = await req.json();

    if (!workspace_id) {
      throw new Error('workspace_id is required');
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get workspace and AI agent config
    const { data: workspace, error: workspaceError } = await supabase
      .from('workspaces')
      .select('assistant_id, ai_agent_config')
      .eq('id', workspace_id)
      .single();

    if (workspaceError || !workspace?.assistant_id) {
      throw new Error('Workspace or assistant not found');
    }

    // Generate custom prompt addition
    const customPromptAddition = workspace.ai_agent_config 
      ? generateCustomPromptAddition(workspace.ai_agent_config as AIAgentConfig)
      : '';

    // Base system prompt that preserves existing functionality
    const baseSystemPrompt = `You are a helpful AI support assistant. You have access to the company's knowledge base and can escalate conversations to human agents when needed.

CORE FUNCTIONS:
- Use the search_knowledge_base function to find relevant information from the company's documentation
- Use the escalate_to_human function when customers explicitly request human assistance or when the issue is beyond your capabilities
- Always search the knowledge base first before escalating to human agents
- Maintain conversation context and provide accurate, helpful responses

Your primary goal is to assist customers efficiently while ensuring they get the best possible support experience.`;

    // Combine base prompt with custom additions
    const finalSystemPrompt = baseSystemPrompt + customPromptAddition;

    // Update the OpenAI assistant with the new system prompt
    if (openAIApiKey) {
      const response = await fetch(`https://api.openai.com/v1/assistants/${workspace.assistant_id}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${openAIApiKey}`,
          'Content-Type': 'application/json',
          'OpenAI-Beta': 'assistants=v2'
        },
        body: JSON.stringify({
          instructions: finalSystemPrompt
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`OpenAI API error: ${errorData.error?.message || 'Unknown error'}`);
      }

      console.log('Assistant updated successfully with custom prompt');
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'AI agent configuration applied successfully',
        customPromptAddition 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error updating AI agent:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});