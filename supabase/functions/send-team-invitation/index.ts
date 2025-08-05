import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface InvitationRequest {
  email: string;
  role: 'admin' | 'agent';
  workspace_id: string;
  workspace_name: string;
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    // Create admin client
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { email, role, workspace_id, workspace_name }: InvitationRequest = await req.json();

    console.log('Sending invitation to:', email, 'for workspace:', workspace_name);

    // Check if user already exists by looking up in profiles table
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('user_id')
      .eq('email', email)
      .single();
    
    if (existingProfile) {
      // User exists, add them directly to workspace
      const { error: memberError } = await supabase
        .from('workspace_members')
        .insert({
          workspace_id,
          user_id: existingProfile.user_id,
          role,
          joined_at: new Date().toISOString()
        });

      if (memberError) {
        console.error('Error adding existing user to workspace:', memberError);
        throw memberError;
      }

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'User already exists and has been added to workspace' 
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }

    // User doesn't exist, send invitation email
    const redirectUrl = `${Deno.env.get('SUPABASE_URL').replace('.supabase.co', '.lovableproject.com')}/`;
    
    const { data, error } = await supabase.auth.admin.inviteUserByEmail(email, {
      redirectTo: redirectUrl,
      data: {
        invited_to_workspace: workspace_id,
        invitation_role: role,
        workspace_name: workspace_name
      }
    });

    if (error) {
      console.error('Error sending invitation:', error);
      throw error;
    }

    // Store invitation record
    const { error: invitationError } = await supabase
      .from('workspace_invitations')
      .insert({
        workspace_id,
        email,
        role,
        invited_by: data.user.id // This will be set by the RLS policy context
      });

    if (invitationError) {
      console.error('Error storing invitation record:', invitationError);
      // Don't throw here as the email was already sent
    }

    console.log('Invitation sent successfully to:', email);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Invitation sent successfully',
        user: data.user
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );

  } catch (error: any) {
    console.error('Error in send-team-invitation function:', error);
    return new Response(
      JSON.stringify({ 
        error: error.message || 'Failed to send invitation' 
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  }
};

serve(handler);