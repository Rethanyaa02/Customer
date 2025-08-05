import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SendReplyRequest {
  workspace_id: string;
  contact_id: string;
  reply_content: string;
  original_subject: string;
  to_email: string;
  to_name: string;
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
    const {
      workspace_id,
      contact_id,
      reply_content,
      original_subject,
      to_email,
      to_name
    }: SendReplyRequest = await req.json();

    if (!workspace_id || !contact_id || !reply_content || !to_email) {
      return new Response('Missing required fields', {
        status: 400,
        headers: corsHeaders
      });
    }

    // Get SMTP configuration
    const { data: smtpConfig, error: configError } = await supabase
      .from('workspace_imap_smtp_configs')
      .select('*')
      .eq('workspace_id', workspace_id)
      .single();

    if (configError || !smtpConfig) {
      throw new Error('SMTP configuration not found or not configured');
    }

    // Prepare subject with RE: prefix, ensuring it stays under 2000 characters
    let subject: string;
    if (!original_subject) {
      subject = "Your Support Request";
    } else if (original_subject.startsWith('RE:') || original_subject.startsWith('Re:')) {
      // Already has a reply prefix, just ensure it's not too long
      subject = original_subject.length > 1999 ? original_subject.substring(0, 1999) : original_subject;
    } else {
      // Add RE: prefix and ensure total length is under 2000 characters
      const maxOriginalLength = 1999 - 4; // Account for "RE: " prefix (4 characters)
      const truncatedOriginal = original_subject.length > maxOriginalLength
        ? original_subject.substring(0, maxOriginalLength)
        : original_subject;
      subject = `RE: ${truncatedOriginal}`;
    }

    // Use the SMTP sending function
    const { data: emailResult, error: emailError } = await supabase.functions.invoke('send-smtp-email', {
      body: {
        workspace_id,
        to: to_email,
        subject: subject,
        body: reply_content,
        html_body: reply_content.replace(/\n/g, '<br>'),
        contact_id: contact_id
      }
    });

    if (emailError) {
      console.error('SMTP send error:', emailError);
      throw new Error(`Failed to send email: ${emailError.message}`);
    }

    console.log('Email sent successfully via SMTP:', emailResult);

    return new Response(JSON.stringify({
      success: true,
      message: 'Email sent successfully via SMTP'
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Error in send-email-reply:', error);
    return new Response(JSON.stringify({
      error: 'Internal server error',
      details: error.message
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});