import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SetupDomainRequest {
  domain: string;
  email: string;
  workspace_id: string;
}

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
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    if (!resendApiKey) {
      throw new Error('RESEND_API_KEY not configured');
    }

    const { domain, email, workspace_id }: SetupDomainRequest = await req.json();

    // Validate inputs
    if (!domain || !email || !workspace_id) {
      return new Response('Missing required fields', { 
        status: 400, 
        headers: corsHeaders 
      });
    }

    // Create domain in Resend
    const resendResponse = await fetch('https://api.resend.com/domains', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: domain,
        region: 'us-east-1'
      }),
    });

    if (!resendResponse.ok) {
      const error = await resendResponse.text();
      console.error('Resend API error:', error);
      throw new Error(`Failed to create domain in Resend: ${error}`);
    }

    const resendData = await resendResponse.json();
    console.log('Domain created in Resend:', resendData);

    // Store configuration in database
    const { error: dbError } = await supabase
      .from('workspace_email_sending_configs')
      .upsert({
        workspace_id,
        sending_domain: domain,
        sending_email: email,
        resend_domain_id: resendData.id,
        domain_status: 'pending',
        sender_verified: false
      }, {
        onConflict: 'workspace_id'
      });

    if (dbError) {
      console.error('Database error:', dbError);
      throw new Error('Failed to save configuration');
    }

    return new Response(JSON.stringify({ 
      success: true, 
      domain_id: resendData.id,
      status: 'pending'
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Error in setup-resend-domain:', error);
    return new Response(JSON.stringify({ 
      error: 'Internal server error',
      details: error.message 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});