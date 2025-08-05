import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  const { headers } = req;
  const upgradeHeader = headers.get("upgrade") || "";

  if (upgradeHeader.toLowerCase() !== "websocket") {
    return new Response("Expected WebSocket connection", { status: 400 });
  }

  const url = new URL(req.url);
  const threadId = url.searchParams.get('thread_id');
  const workspaceId = url.searchParams.get('workspace_id');

  if (!threadId || !workspaceId) {
    return new Response("Missing thread_id or workspace_id", { status: 400 });
  }

  const { socket, response } = Deno.upgradeWebSocket(req);
  
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  socket.onopen = () => {
    console.log('Widget WebSocket connected for thread:', threadId);
    
    // Set up real-time subscription for new messages
    const channel = supabase
      .channel(`widget-${threadId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'contact_interactions',
          filter: `thread_id=eq.${threadId}`
        },
        (payload) => {
          console.log('New message received for widget:', payload);
          const newInteraction = payload.new;
          
          // Only send messages from agents or assistants (not user messages)
          const metadata = newInteraction.metadata as any;
          const isAgent = metadata?.sender === 'agent';
          const isAssistant = metadata?.sender === 'assistant';
          const isSystem = metadata?.sender === 'system';
          
          if (isAgent || isAssistant || isSystem) {
            const message = {
              type: 'new_message',
              data: {
                id: newInteraction.id,
                sender: isAgent ? 'agent' : isSystem ? 'system' : 'ai',
                content: newInteraction.content || '',
                timestamp: new Date(newInteraction.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                isEscalated: newInteraction.status === 'escalated'
              }
            };
            
            socket.send(JSON.stringify(message));
          }
        }
      )
      .subscribe();

    // Send connection confirmation
    socket.send(JSON.stringify({
      type: 'connected',
      thread_id: threadId
    }));
  };

  socket.onmessage = (event) => {
    try {
      const message = JSON.parse(event.data);
      console.log('Received message from widget:', message);
      
      // Handle ping/keepalive
      if (message.type === 'ping') {
        socket.send(JSON.stringify({ type: 'pong' }));
      }
    } catch (error) {
      console.error('Error parsing message:', error);
    }
  };

  socket.onclose = () => {
    console.log('Widget WebSocket disconnected for thread:', threadId);
  };

  socket.onerror = (error) => {
    console.error('Widget WebSocket error:', error);
  };

  return response;
});
