import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface CloudmailinPayload {
  headers: {
    from: string;
    to: string;
    subject: string;
    date: string;
    message_id: string;
    [key: string]: any;
  };
  envelope: {
    to: string;
    from: string;
    recipients: string[];
    [key: string]: any;
  };
  plain: string;
  html: string;
  reply_plain?: string;
  attachments: Array<{
    content?: string;
    url?: string;
    file_name: string;
    content_type: string;
    size: number;
    disposition: string;
    content_id?: string;
  }>;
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

/**
 * Detects if an email is a forwarding verification request from email providers
 */
async function detectForwardingVerification(
  payload: CloudmailinPayload, 
  configuredEmail: string, 
  workspaceId: string
): Promise<boolean> {
  const subject = payload.headers.subject?.toLowerCase() || '';
  const fromAddress = payload.headers.from?.toLowerCase() || '';
  const content = (payload.plain || payload.html || '').toLowerCase();

  // Check for common forwarding verification indicators
  const isForwardingEmail = (
    // Subject contains forwarding confirmation keywords
    (subject.includes('forwarding') && subject.includes('confirmation')) ||
    subject.includes('forwarding verification') ||
    subject.includes('auto-forward') ||
    subject.includes('forward mail') ||
    
    // From address is from known email providers' forwarding services
    fromAddress.includes('forwarding-noreply@google.com') ||
    fromAddress.includes('forwarding@outlook.com') ||
    fromAddress.includes('forwarding@yahoo.com') ||
    fromAddress.includes('noreply@gmail.com') ||
    
    // Content contains forwarding-related text
    content.includes('automatically forward mail') ||
    content.includes('forward messages to your address') ||
    content.includes('email forwarding request') ||
    content.includes('forwarding confirmation')
  );

  if (!isForwardingEmail) {
    return false;
  }

  // Check if the content mentions the configured support email
  const mentionsConfiguredEmail = content.includes(configuredEmail.toLowerCase());
  
  if (mentionsConfiguredEmail) {
    console.log(`Forwarding verification email detected for ${configuredEmail}`);
    return true;
  }

  console.log('Forwarding email detected but does not mention configured email:', configuredEmail);
  return false;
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
    const payload: CloudmailinPayload = await req.json();
    console.log('Received Cloudmailin payload:', JSON.stringify(payload, null, 2));

    // Extract the 'to' email address (this will be the Cloudmailin forwarding address)
    const cloudmailinAddress = payload.envelope.to || payload.headers.to;
    
    // Extract the original sender information from headers
    // Cloudmailin preserves the original sender in the headers.from field
    const originalFromHeader = payload.headers.from;
    console.log('Original From header:', originalFromHeader);
    console.log('Envelope from:', payload.envelope.from);
    
    console.log('Looking for workspace with Cloudmailin address:', cloudmailinAddress);

    // Find the workspace that matches this Cloudmailin forwarding address
    const { data: emailConfig, error: configError } = await supabase
      .from('workspace_email_configs')
      .select('workspace_id, support_email')
      .eq('cloudmailin_address', cloudmailinAddress)
      .single();

    if (configError || !emailConfig) {
      console.error('No workspace found for Cloudmailin address:', cloudmailinAddress, configError);
      return new Response('No workspace configuration found', { 
        status: 404, 
        headers: corsHeaders 
      });
    }

    const workspaceId = emailConfig.workspace_id;
    console.log('Found workspace:', workspaceId);

    // Check if this is a forwarding verification email
    const isForwardingVerification = await detectForwardingVerification(
      payload, 
      emailConfig.support_email, 
      workspaceId
    );

    // Extract sender email and name from the original from header
    // Format can be: "Name <email@domain.com>" or just "email@domain.com"
    let senderEmail = '';
    let senderName = '';

    if (originalFromHeader.includes('<') && originalFromHeader.includes('>')) {
      // Format: "Daniel D'Souza <daniel.dsouza@adya.ai>"
      const emailMatch = originalFromHeader.match(/<([^>]+)>/);
      const nameMatch = originalFromHeader.match(/^([^<]+)</);
      
      senderEmail = emailMatch ? emailMatch[1].trim() : originalFromHeader;
      senderName = nameMatch ? nameMatch[1].trim().replace(/"/g, '') : senderEmail;
    } else {
      // Format: just "email@domain.com"
      senderEmail = originalFromHeader.trim();
      senderName = senderEmail.split('@')[0]; // Use part before @ as fallback name
    }

    console.log('Extracted sender email:', senderEmail);
    console.log('Extracted sender name:', senderName);

    // If this is a forwarding verification email but sender doesn't match configured email,
    // we still want to process it if it mentions the configured email in the content
    if (isForwardingVerification) {
      console.log('Detected forwarding verification email');
      // Use a generic contact for verification emails
      senderEmail = originalFromHeader;
      senderName = 'Email Forwarding Verification';
    }

    // Check if contact already exists, if not create one
    let contactId = null;
    const { data: existingContact } = await supabase
      .from('contacts')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('email', senderEmail)
      .single();

    if (existingContact) {
      contactId = existingContact.id;
    } else {
      const { data: newContact, error: contactError } = await supabase
        .from('contacts')
        .insert({
          workspace_id: workspaceId,
          name: senderName || senderEmail,
          email: senderEmail,
          metadata: {
            source: 'email',
            first_seen: new Date().toISOString()
          }
        })
        .select('id')
        .single();

      if (contactError) {
        console.error('Error creating contact:', contactError);
        return new Response('Error creating contact', { 
          status: 500, 
          headers: corsHeaders 
        });
      }
      contactId = newContact.id;
    }

    // Create the email interaction
    const emailContent = payload.html || payload.plain || '';
    const attachmentData = payload.attachments?.map(att => ({
      file_name: att.file_name,
      content_type: att.content_type,
      size: att.size,
      disposition: att.disposition,
      url: att.url,
      content_id: att.content_id
    })) || [];

    const { error: interactionError } = await supabase
      .from('contact_interactions')
      .insert({
        workspace_id: workspaceId,
        contact_id: contactId,
        interaction_type: 'email',
        subject: payload.headers.subject || 'No Subject',
        content: emailContent,
        status: 'active',
        metadata: {
          email_headers: payload.headers,
          envelope: payload.envelope,
          attachments: attachmentData,
          message_id: payload.headers.message_id,
          original_date: payload.headers.date,
          plain_content: payload.plain,
          html_content: payload.html,
          reply_plain: payload.reply_plain,
          is_forwarding_verification: isForwardingVerification,
          configured_email: emailConfig.support_email
        }
      });

    if (interactionError) {
      console.error('Error creating interaction:', interactionError);
      return new Response('Error creating interaction', { 
        status: 500, 
        headers: corsHeaders 
      });
    }

    console.log('Successfully processed email for workspace:', workspaceId);

    return new Response(JSON.stringify({ 
      success: true, 
      workspace_id: workspaceId,
      contact_id: contactId 
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Error processing webhook:', error);
    return new Response(JSON.stringify({ 
      error: 'Internal server error',
      details: error.message 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
