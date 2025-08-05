import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ImapConfig {
  workspace_id: string;
  sender_name: string;
  sender_email: string;
  username: string;
  password: string;
  imap_host: string;
  imap_port: number;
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

// Simple IMAP client implementation using Deno's net API
class SimpleImapClient {
  private conn: Deno.Conn | null = null;
  private host: string;
  private port: number;
  private username: string;
  private password: string;

  constructor(host: string, port: number, username: string, password: string) {
    this.host = host;
    this.port = port;
    this.username = username;
    this.password = password;
  }

  async connect(): Promise<void> {
    try {
      this.conn = await Deno.connectTls({
        hostname: this.host,
        port: this.port,
      });

      // Read initial server greeting
      await this.readResponse();

      // Login
      await this.sendCommand(`LOGIN ${this.username} ${this.password}`);

      // Select INBOX
      await this.sendCommand('SELECT INBOX');
    } catch (error) {
      console.error('IMAP connection error:', error);
      throw new Error(`Failed to connect to IMAP server: ${error.message}`);
    }
  }

  async sendCommand(command: string): Promise<string> {
    if (!this.conn) throw new Error('Not connected');

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    await this.conn.write(encoder.encode(`${command}\r\n`));
    return await this.readResponse();
  }

  async readResponse(): Promise<string> {
    if (!this.conn) throw new Error('Not connected');

    const decoder = new TextDecoder();
    const buffer = new Uint8Array(4096);
    const bytesRead = await this.conn.read(buffer);

    if (bytesRead === null) throw new Error('Connection closed');

    return decoder.decode(buffer.subarray(0, bytesRead));
  }

  async fetchNewEmails(): Promise<any[]> {
    try {
      // Search for unseen emails
      const searchResponse = await this.sendCommand('SEARCH UNSEEN');
      console.log('Search response:', searchResponse);

      // Parse message IDs from response
      const messageIds = this.parseMessageIds(searchResponse);
      console.log('Found unseen message IDs:', messageIds);

      const emails = [];

      for (const msgId of messageIds) {
        try {
          // Fetch email headers and body
          const headerResponse = await this.sendCommand(`FETCH ${msgId} (ENVELOPE BODY[HEADER] BODY[TEXT])`);
          const email = this.parseEmail(headerResponse, msgId);
          if (email) {
            emails.push(email);

            // Mark as seen
            await this.sendCommand(`STORE ${msgId} +FLAGS (\\Seen)`);
          }
        } catch (error) {
          console.error(`Error fetching email ${msgId}:`, error);
        }
      }

      return emails;
    } catch (error) {
      console.error('Error fetching emails:', error);
      return [];
    }
  }

  private parseMessageIds(response: string): string[] {
    // Simple parsing of SEARCH response
    const match = response.match(/\* SEARCH (.+)/);
    if (!match) return [];

    return match[1].trim().split(' ').filter(id => id && id !== '');
  }

  private parseEmail(response: string, msgId: string): any | null {
    try {
      // Basic email parsing - in production, use a proper email parser
      const lines = response.split('\r\n');

      let subject = '';
      let from = '';
      let to = '';
      let date = '';
      let bodyStartIndex = -1;

      // Parse headers
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.startsWith('Subject: ')) {
          subject = line.substring(9);
        } else if (line.startsWith('From: ')) {
          from = line.substring(6);
        } else if (line.startsWith('To: ')) {
          to = line.substring(4);
        } else if (line.startsWith('Date: ')) {
          date = line.substring(6);
        } else if (line === '' && bodyStartIndex === -1) {
          bodyStartIndex = i + 1;
          break;
        }
      }

      // Get body content
      const body = bodyStartIndex >= 0
        ? lines.slice(bodyStartIndex).join('\n').trim()
        : '';

      // Extract email address from "From" field
      const emailMatch = from.match(/<([^>]+)>/);
      const senderEmail = emailMatch ? emailMatch[1] : from;

      // Extract name from "From" field
      const nameMatch = from.match(/^([^<]+)</);
      const senderName = nameMatch ? nameMatch[1].trim().replace(/"/g, '') : senderEmail;

      return {
        messageId: msgId,
        subject: subject || '(No Subject)',
        from: senderEmail,
        senderName: senderName,
        to: to,
        date: date,
        body: body,
        receivedAt: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error parsing email:', error);
      return null;
    }
  }

  async disconnect(): Promise<void> {
    if (this.conn) {
      try {
        await this.sendCommand('LOGOUT');
        this.conn.close();
      } catch (error) {
        console.error('Error disconnecting:', error);
      }
      this.conn = null;
    }
  }
}

async function fetchEmailsForWorkspace(config: ImapConfig): Promise<void> {
  const client = new SimpleImapClient(
    config.imap_host,
    config.imap_port,
    config.username,
    config.password
  );

  try {
    console.log(`Connecting to IMAP for workspace ${config.workspace_id}`);
    await client.connect();

    const emails = await client.fetchNewEmails();
    console.log(`Found ${emails.length} new emails for workspace ${config.workspace_id}`);

    for (const email of emails) {
      await processEmail(email, config);
    }
  } catch (error) {
    console.error(`Error processing emails for workspace ${config.workspace_id}:`, error);
  } finally {
    await client.disconnect();
  }
}

async function processEmail(email: any, config: ImapConfig): Promise<void> {
  try {
    // Find or create contact
    let contact = null;

    if (email.from) {
      const { data: existingContact } = await supabase
        .from('contacts')
        .select('*')
        .eq('workspace_id', config.workspace_id)
        .eq('email', email.from)
        .single();

      if (existingContact) {
        contact = existingContact;
      } else {
        // Create new contact
        const { data: newContact, error: contactError } = await supabase
          .from('contacts')
          .insert({
            workspace_id: config.workspace_id,
            name: email.senderName || email.from,
            email: email.from,
            metadata: {
              source: 'imap_email',
              first_contact: email.receivedAt
            }
          })
          .select()
          .single();

        if (contactError) {
          console.error('Error creating contact:', contactError);
          return;
        }

        contact = newContact;
      }
    }

    // Store email as interaction
    const { error: interactionError } = await supabase
      .from('contact_interactions')
      .insert({
        workspace_id: config.workspace_id,
        contact_id: contact?.id || null,
        interaction_type: 'email',
        subject: email.subject,
        content: email.body,
        status: 'active',
        metadata: {
          sender: 'customer',
          from_email: email.from,
          to_email: email.to,
          message_id: email.messageId,
          received_via: 'imap',
          original_date: email.date
        }
      });

    if (interactionError) {
      console.error('Error storing email interaction:', interactionError);
    } else {
      console.log(`Successfully stored email from ${email.from} with subject: ${email.subject}`);
    }
  } catch (error) {
    console.error('Error processing email:', error);
  }
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Starting IMAP email fetch for all workspaces...');

    // Get all workspace IMAP configurations
    const { data: configs, error } = await supabase
      .from('workspace_imap_smtp_configs')
      .select('*');

    if (error) {
      console.error('Error fetching IMAP configurations:', error);
      throw error;
    }

    console.log(`Found ${configs?.length || 0} workspace configurations`);

    if (configs && configs.length > 0) {
      // Process each workspace configuration
      for (const config of configs) {
        try {
          await fetchEmailsForWorkspace(config);
        } catch (error) {
          console.error(`Error processing workspace ${config.workspace_id}:`, error);
          // Continue with other workspaces even if one fails
        }
      }
    }

    return new Response(JSON.stringify({
      success: true,
      processed_workspaces: configs?.length || 0,
      message: 'IMAP email fetch completed'
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Error in fetch-imap-emails:', error);
    return new Response(JSON.stringify({
      error: 'Internal server error',
      details: error.message
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});