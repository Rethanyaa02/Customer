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
    const { workspace_id, contact_id, email, session_id, first_name, last_name } = await req.json();
    
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY');
    
    if (!openaiApiKey) {
      throw new Error('OpenAI API key not configured');
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    let threadData = null;
    let contactData = null;

    // If we have contact_id, look up their thread
    if (contact_id) {
      const { data } = await supabase
        .from('user_threads')
        .select('thread_id')
        .eq('workspace_id', workspace_id)
        .eq('contact_id', contact_id)
        .maybeSingle();
      
      if (data) {
        threadData = data;
      }
      
      // Get contact info
      const { data: contact } = await supabase
        .from('contacts')
        .select('*')
        .eq('id', contact_id)
        .single();
      contactData = contact;
    }
    
    // If no thread found and we have contact details, try to find or create contact
    if (!threadData && (email || first_name || last_name)) {
      let contact = null;
      
      // Try to find existing contact by email if provided
      if (email) {
        const { data: existingContact } = await supabase
          .from('contacts')
          .select('*')
          .eq('workspace_id', workspace_id)
          .eq('email', email)
          .maybeSingle();
        
        if (existingContact) {
          contact = existingContact;
          
          // Update contact with any new information
          const updateData = {};
          if (first_name && last_name && !existingContact.name.includes(first_name)) {
            updateData.name = `${first_name} ${last_name}`.trim();
          } else if (first_name && !existingContact.name.includes(first_name)) {
            updateData.name = first_name;
          } else if (last_name && !existingContact.name.includes(last_name)) {
            updateData.name = last_name;
          }
          
          if (Object.keys(updateData).length > 0) {
            const { data: updatedContact } = await supabase
              .from('contacts')
              .update(updateData)
              .eq('id', contact.id)
              .select('*')
              .single();
            if (updatedContact) contact = updatedContact;
          }
        }
      }
      
      // If no existing contact found, create a new one
      if (!contact) {
        const contactName = [first_name, last_name].filter(Boolean).join(' ').trim() || 'Website Visitor';
        const { data: newContact, error: contactError } = await supabase
          .from('contacts')
          .insert({
            workspace_id,
            name: contactName,
            email: email || null,
            status: 'active'
          })
          .select('*')
          .single();

        if (!contactError && newContact) {
          contact = newContact;
        }
      }
      
      if (contact) {
        contactData = contact;
        
        // Check if this contact has a thread
        const { data } = await supabase
          .from('user_threads')
          .select('thread_id')
          .eq('workspace_id', workspace_id)
          .eq('contact_id', contact.id)
          .maybeSingle();
        
        if (data) {
          threadData = data;
        }
      }
    }
    
    // If no thread found and we have session_id (anonymous user), check for anonymous thread
    if (!threadData && session_id && !email && !first_name && !last_name) {
      // First, try to find existing thread by session_id
      const { data: existingThread } = await supabase
        .from('user_threads')
        .select('thread_id, contact_id')
        .eq('workspace_id', workspace_id)
        .eq('session_id', session_id)
        .eq('is_anonymous', true)
        .maybeSingle();
      
      if (existingThread) {
        threadData = { thread_id: existingThread.thread_id };
        // Also get the contact data if it exists
        if (existingThread.contact_id) {
          const { data: contact } = await supabase
            .from('contacts')
            .select('*')
            .eq('id', existingThread.contact_id)
            .single();
          contactData = contact;
        }
      }
    }

    // If still no thread, create a new one
    if (!threadData) {
      // For anonymous users (no contact details provided), create contact first if we have session_id
      if (!contactData && session_id && !email && !first_name && !last_name) {
        const { data: newContact, error: contactError } = await supabase
          .from('contacts')
          .insert({
            workspace_id,
            name: `Anonymous User ${session_id.slice(-8)}`,
            status: 'active',
            external_id: session_id
          })
          .select('*')
          .single();

        if (!contactError && newContact) {
          contactData = newContact;
        }
      }

      // Create new OpenAI thread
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
      
      // Save thread to database with contact_id if we have one
      const threadInsert = {
        workspace_id,
        thread_id: thread.id,
        contact_id: contactData?.id || null,
        is_anonymous: !!(session_id && !email && !first_name && !last_name), // Anonymous only if no contact details provided
        session_id: session_id || null
      };
      
      const { data, error } = await supabase
        .from('user_threads')
        .insert(threadInsert)
        .select()
        .single();
      
      if (error) {
        console.error('Error saving thread:', error);
        // Continue anyway, we have the thread ID
      }
      
      threadData = { thread_id: thread.id };
    }

    return new Response(
      JSON.stringify({
        success: true,
        thread_id: threadData.thread_id,
        contact: contactData
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in get-user-thread function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});