import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import nodemailer from "npm:nodemailer";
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

interface EmailRequest {
  workspace_id: string;
  to: string;
  subject: string;
  body: string;
  html_body?: string;
  thread_id?: string;
  contact_id?: string;
  reply_to_message_id?: string;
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
    const { workspace_id, to, subject, body, html_body, thread_id, contact_id, reply_to_message_id }: EmailRequest = await req.json();

    if (!workspace_id || !to || !subject || !body) {
      return new Response(JSON.stringify({
        error: 'Missing required fields: workspace_id, to, subject, body'
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get workspace email configuration
    const { data: emailConfig, error: configError } = await supabase
      .from('workspace_email_sending_configs')
      .select('*')
      .eq('workspace_id', workspace_id)
      .eq('domain_status', 'verified')
      .eq('sender_verified', true)
      .single();

    if (configError || !emailConfig) {
      console.error('No verified email configuration found for workspace:', workspace_id);
      return new Response(JSON.stringify({
        error: 'Email configuration not found or not verified'
      }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Create SMTP transporter based on configuration
    const transporter = nodemailer.createTransporter({
      host: emailConfig.smtp_host || 'smtp.gmail.com',
      port: emailConfig.smtp_port || 587,
      secure: emailConfig.smtp_secure || false, // true for 465, false for other ports
      auth: {
        user: emailConfig.smtp_username,
        pass: emailConfig.smtp_password,
      },
    });

    // Prepare email headers
    const emailHeaders: any = {
      from: `"${emailConfig.sender_name || 'Support Team'}" <${emailConfig.sender_email}>`,
      to,
      subject,
      text: body,
    };

    // Add HTML content if provided
    if (html_body) {
      emailHeaders.html = html_body;
    }

    // Add reply-to headers if this is a reply
    if (reply_to_message_id) {
      emailHeaders.inReplyTo = reply_to_message_id;
      emailHeaders.references = reply_to_message_id;
    }

    // Add thread ID to headers for tracking
    if (thread_id) {
      emailHeaders['X-Thread-ID'] = thread_id;
    }

    console.log('Sending email with configuration:', {
      workspace_id,
      to,
      subject,
      thread_id,
      contact_id
    });

    // Send the email
    const info = await transporter.sendMail(emailHeaders);

    // Store the sent email interaction in the database
    const { error: interactionError } = await supabase
      .from('contact_interactions')
      .insert({
        workspace_id,
        contact_id,
        thread_id,
        interaction_type: 'email',
        subject,
        content: html_body || body,
        status: 'active',
        metadata: {
          sender: 'agent',
          message_id: info.messageId,
          smtp_response: info.response,
          is_outbound: true,
          reply_to_message_id,
          email_headers: emailHeaders
        }
      });

    if (interactionError) {
      console.error('Error storing email interaction:', interactionError);
      // Don't fail the request if storing fails, just log it
    }
    

    console.log('✅ Email sent successfully:', info.messageId);

    return new Response(JSON.stringify({
      success: true,
      message_id: info.messageId,
      response: info.response
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('❌ Failed to send email:', error);
    return new Response(JSON.stringify({
      error: 'Failed to send email',
      details: error.message
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});