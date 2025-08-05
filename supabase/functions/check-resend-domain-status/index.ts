import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface CheckStatusRequest {
  workspace_id: string;
  domain_id: string;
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

    const { workspace_id, domain_id }: CheckStatusRequest = await req.json();

    if (!workspace_id || !domain_id) {
      return new Response('Missing required fields', { 
        status: 400, 
        headers: corsHeaders 
      });
    }

    // Verify domain using Resend's verify endpoint
    const verifyResponse = await fetch(`https://api.resend.com/domains/${domain_id}/verify`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!verifyResponse.ok) {
      const error = await verifyResponse.text();
      console.error('Resend verify API error:', error);
      
      // If it's a rate limit error, still try to get current status
      if (!error.includes('rate_limit_exceeded')) {
        throw new Error(`Failed to verify domain: ${error}`);
      }
      console.log('Rate limit hit during verify, proceeding to get current status');
    } else {
      const verifyData = await verifyResponse.json();
      console.log('Domain verify response from Resend:', verifyData);
    }

    // Add a small delay to avoid rate limiting and allow verification to propagate
    await new Promise(resolve => setTimeout(resolve, 1000));

    // After verification attempt, get the current domain status
    const resendResponse = await fetch(`https://api.resend.com/domains/${domain_id}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!resendResponse.ok) {
      const error = await resendResponse.text();
      console.error('Resend API error:', error);
      throw new Error(`Failed to check domain status: ${error}`);
    }

    const domainData = await resendResponse.json();
    console.log('Domain status from Resend:', domainData);

    // Determine status
    const isVerified = domainData.status === 'verified';
    const domainStatus = isVerified ? 'verified' : 
                        domainData.status === 'failed' ? 'failed' : 'pending';

    // Update database
    const { error: dbError } = await supabase
      .from('workspace_email_sending_configs')
      .update({
        domain_status: domainStatus,
        sender_verified: isVerified // For simplicity, assume sender is verified when domain is verified
      })
      .eq('workspace_id', workspace_id)
      .eq('resend_domain_id', domain_id);

    if (dbError) {
      console.error('Database error:', dbError);
      throw new Error('Failed to update configuration');
    }

    return new Response(JSON.stringify({ 
      success: true, 
      verified: isVerified,
      status: domainStatus,
      domain_data: domainData,
      dns_records: domainData.records || []
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Error in check-resend-domain-status:', error);
    return new Response(JSON.stringify({ 
      error: 'Internal server error',
      details: error.message 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});