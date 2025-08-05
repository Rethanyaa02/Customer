import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ContactData {
  name: string;
  email?: string;
  phone?: string;
  external_id?: string;
  tags?: string[];
  status?: 'active' | 'inactive';
  metadata?: Record<string, any>;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { csvData, workspace_id } = await req.json();
    
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Parse CSV data
    const lines = csvData.split('\n').filter((line: string) => line.trim());
    
    const contacts: ContactData[] = [];
    const errors: string[] = [];
    
    for (let i = 0; i < lines.length; i++) {
      try {
        const values = lines[i].split(',').map((v: string) => v.trim());
        const contact: ContactData = { name: '' };
        
        // Assume format: Name, Email, Phone
        if (values.length >= 1) contact.name = values[0];
        if (values.length >= 2) contact.email = values[1] || undefined;
        if (values.length >= 3) contact.phone = values[2] || undefined;
        
        if (!contact.name) {
          errors.push(`Row ${i + 1}: Name is required`);
          continue;
        }
        
        contacts.push(contact);
      } catch (error) {
        errors.push(`Row ${i + 1}: ${error.message}`);
      }
    }

    if (contacts.length === 0) {
      return new Response(
        JSON.stringify({ error: 'No valid contacts found', errors }),
        { 
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    // Insert or update contacts
    const results = [];
    for (const contact of contacts) {
      try {
        // Check if contact exists by email or external_id
        let existingContact = null;
        if (contact.email) {
          const { data } = await supabase
            .from('contacts')
            .select('id')
            .eq('workspace_id', workspace_id)
            .eq('email', contact.email)
            .maybeSingle();
          existingContact = data;
        }
        
        if (!existingContact && contact.external_id) {
          const { data } = await supabase
            .from('contacts')
            .select('id')
            .eq('workspace_id', workspace_id)
            .eq('external_id', contact.external_id)
            .maybeSingle();
          existingContact = data;
        }

        if (existingContact) {
          // Update existing contact
          const { data, error } = await supabase
            .from('contacts')
            .update({
              ...contact,
              workspace_id,
              updated_at: new Date().toISOString()
            })
            .eq('id', existingContact.id)
            .select()
            .single();

          if (error) throw error;
          
          // Log interaction
          await supabase.from('contact_interactions').insert({
            workspace_id,
            contact_id: data.id,
            interaction_type: 'update',
            subject: 'Contact updated via CSV import',
            content: `Contact updated: ${contact.name}`,
            status: 'resolved'
          });
          
          results.push({ action: 'updated', contact: data });
        } else {
          // Create new contact
          const { data, error } = await supabase
            .from('contacts')
            .insert({
              ...contact,
              workspace_id
            })
            .select()
            .single();

          if (error) throw error;
          
          // Log interaction
          await supabase.from('contact_interactions').insert({
            workspace_id,
            contact_id: data.id,
            interaction_type: 'import',
            subject: 'Contact imported via CSV',
            content: `Contact imported: ${contact.name}`,
            status: 'resolved'
          });
          
          results.push({ action: 'created', contact: data });
        }
      } catch (error) {
        errors.push(`Failed to process ${contact.name}: ${error.message}`);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        imported: results.length,
        errors: errors.length > 0 ? errors : undefined,
        results
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in import-contacts function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});