import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    )

    const { workspace_id } = await req.json()

    if (!workspace_id) {
      return new Response(
        JSON.stringify({ error: 'workspace_id is required' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    console.log('Getting widget config for workspace:', workspace_id)

    // Get widget configuration for the workspace
    const { data: config, error } = await supabase
      .from('widget_configurations')
      .select('*')
      .eq('workspace_id', workspace_id)
      .single()

    if (error && error.code !== 'PGRST116') {
      console.error('Error fetching widget config:', error)
      return new Response(
        JSON.stringify({ error: 'Failed to fetch widget configuration' }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Return default config if none exists
    const widgetConfig = config || {
      position: 'bottom-right',
      assistant_name: 'Support Assistant',
      profile_image_url: null,
      bubble_color: '#2563eb',
      window_size: 'small',
      opening_message: "Hello! I'm here to help. How can I assist you today?",
      require_user_identification: false
    }

    return new Response(
      JSON.stringify({ config: widgetConfig }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('Unexpected error:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})