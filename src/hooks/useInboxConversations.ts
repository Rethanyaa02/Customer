import { useState, useEffect, useCallback } from "react";
import { apiClient } from "@/integrations/api/client";
import { useWorkspace } from "@/contexts/WorkspaceContext";

export interface InboxConversation {
  id: string;
  contact_id?: string;
  customer_name: string;
  customer_email?: string;
  channel: string;
  status: string;
  last_message: string;
  timestamp: string;
  unread: boolean;
  avatar: string;
  interaction_type: string;
  thread_id?: string;
}

export interface ConversationMessage {
  id: string;
  sender: 'customer' | 'ai' | 'agent';
  content: string;
  timestamp: string;
  avatar: string;
  isHtml?: boolean;
}

export interface CustomerDetails {
  id?: string;
  name: string;
  email?: string;
  phone?: string;
  total_conversations: number;
  last_activity: string;
  tags?: string[];
  status?: string;
}

// Helper function to clean Anonymous User names but preserve WhatsApp numbers
const cleanAnonymousUserName = (name: string): string => {
  if (name.startsWith('Anonymous User ') && !name.startsWith('WhatsApp User ')) {
    return 'Anonymous User';
  }
  return name;
};

export const useInboxConversations = () => {
  const [conversations, setConversations] = useState<InboxConversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<InboxConversation | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [customerDetails, setCustomerDetails] = useState<CustomerDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { workspace } = useWorkspace();

  const fetchConversations = async () => {
    if (!workspace?.id) return;

    try {
      setLoading(true);
      setError(null);

      // Fetch all interactions with contact details
      const response = await apiClient.getConversations(workspace.id);
      const interactions = response.conversations || [];

      // Group interactions by contact or thread for anonymous users
      const conversationMap = new Map<string, InboxConversation>();
      const interactionGroups = new Map<string, any[]>();

      // First, group all interactions by conversation key
      interactions?.forEach((interaction) => {
        const key = interaction.contact_id || interaction.thread_id || interaction.id;
        if (!interactionGroups.has(key)) {
          interactionGroups.set(key, []);
        }
        interactionGroups.get(key)!.push(interaction);
      });

      // Then, create conversation entries based on grouped interactions
      interactionGroups.forEach((groupInteractions, key) => {
        // Sort interactions by created_at to get the latest one
        const sortedInteractions = groupInteractions.sort((a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );

        const latestInteraction = sortedInteractions[0];
        const contact = latestInteraction.contact; // Updated to match new API structure

        const customerName = contact?.name || 'Anonymous User';
        const customerEmail = contact?.email;
        const avatar = contact?.name ? contact.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : 'AU';

        const channelMap = {
          'chat': 'Chat',
          'email': 'Email',
          'phone': 'Voice',
          'whatsapp': 'WhatsApp'
        };

        // Determine conversation status based on ALL interactions in the group
        const hasEscalated = groupInteractions.some(i => i.status === 'escalated');
        const hasActive = groupInteractions.some(i => i.status === 'active');
        const hasInProgress = groupInteractions.some(i => i.status === 'in-progress');
        const hasResolved = groupInteractions.some(i => i.status === 'resolved');

        let conversationStatus = 'Closed';
        if (hasEscalated) conversationStatus = 'Escalated';
        else if (hasInProgress) conversationStatus = 'In Progress';
        else if (hasActive) conversationStatus = 'Open';
        else if (hasResolved) conversationStatus = 'Resolved';

        conversationMap.set(key, {
          id: key,
          contact_id: latestInteraction.contact_id,
          customer_name: cleanAnonymousUserName(customerName),
          customer_email: customerEmail,
          channel: channelMap[latestInteraction.interaction_type as keyof typeof channelMap] || 'Unknown',
          status: conversationStatus,
          last_message: latestInteraction.content?.slice(0, 100) + (latestInteraction.content?.length > 100 ? '...' : '') || 'No content',
          timestamp: new Date(latestInteraction.created_at).toLocaleString(),
          unread: hasActive && !hasEscalated, // Unread only if active and not escalated
          avatar: avatar,
          interaction_type: latestInteraction.interaction_type,
          thread_id: latestInteraction.thread_id
        });
      });

      setConversations(Array.from(conversationMap.values()));
    } catch (err) {
      console.error('Error fetching conversations:', err);
      setError('Failed to load conversations');
    } finally {
      setLoading(false);
    }
  };

  const fetchConversationMessages = async (conversation: InboxConversation) => {
    if (!workspace?.id) return;

    try {
      setMessages([]);
      setCustomerDetails(null);

      if (conversation.interaction_type === 'chat' && conversation.thread_id) {
        // For chat conversations, get all messages from this thread
        const response = await apiClient.getThreadConversations(workspace.id, conversation.thread_id);
        const chatInteractions = response.conversations || [];

        const chatMessages: ConversationMessage[] = chatInteractions?.map(interaction => {
          const metadata = interaction.metadata as any;
          const isAssistant = metadata?.sender === 'assistant';
          const isAgent = metadata?.sender === 'agent';
          const isSystem = metadata?.sender === 'system';

          // For chat widget, if no metadata sender is specified, assume it's from customer
          let sender: 'customer' | 'ai' | 'agent';
          if (isAssistant) {
            sender = 'ai';
          } else if (isAgent) {
            sender = 'agent';
          } else if (isSystem) {
            sender = 'ai'; // System messages should appear as AI messages
          } else {
            sender = 'customer';
          }

          // Determine avatar and display name
          let avatar: string;
          if (isAssistant) {
            avatar = 'AI';
          } else if (isAgent) {
            avatar = 'AG';
          } else if (isSystem) {
            avatar = 'AI';
          } else {
            // Customer message - use proper avatar based on conversation type
            avatar = conversation.customer_name ?
              conversation.customer_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) :
              'AU';
          }

          return {
            id: interaction.id,
            sender,
            content: interaction.content || '',
            timestamp: new Date(interaction.created_at).toLocaleTimeString(),
            avatar
          };
        }) || [];

        setMessages(chatMessages);
      } else if (conversation.interaction_type === 'email') {
        // For email conversations, show the email content
        const response = await apiClient.getConversations(workspace.id);
        const emailInteractions = (response.conversations || [])
          .filter(interaction => interaction.contact_id === conversation.contact_id && interaction.interaction_type === 'email')
          .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

        const emailMessages: ConversationMessage[] = emailInteractions?.map(interaction => {
          // For emails, prefer HTML content over plain text, but fallback to plain text
          const emailContent = (interaction.metadata as any)?.html_content ||
            (interaction.metadata as any)?.plain_content ||
            interaction.content || '';

          return {
            id: interaction.id,
            sender: 'customer',
            content: emailContent,
            timestamp: new Date(interaction.created_at).toLocaleTimeString(),
            avatar: conversation.avatar,
            isHtml: !!(interaction.metadata as any)?.html_content // Flag to indicate HTML content
          };
        }) || [];

        setMessages(emailMessages);
      } else if (conversation.interaction_type === 'whatsapp') {
        // For WhatsApp conversations, show all messages in the thread
        const response = await apiClient.getThreadConversations(workspace.id, conversation.thread_id);
        const whatsappInteractions = response.conversations || [];

        const whatsappMessages: ConversationMessage[] = whatsappInteractions?.map(interaction => {
          const metadata = interaction.metadata as any;
          const isAssistant = metadata?.sender === 'assistant';
          const isAgent = metadata?.sender === 'agent';
          const isSystem = metadata?.sender === 'system';

          return {
            id: interaction.id,
            sender: isAssistant ? 'ai' : isAgent ? 'agent' : 'customer',
            content: interaction.content || '',
            timestamp: new Date(interaction.created_at).toLocaleTimeString(),
            avatar: isAssistant ? 'AI' : isAgent ? 'AG' : isSystem ? 'SYS' : conversation.avatar
          };
        }) || [];

        setMessages(whatsappMessages);
      }

      // Fetch customer details if available
      if (conversation.contact_id) {
        try {
          const contactsResponse = await apiClient.getContacts(workspace.id);
          const contact = contactsResponse.contacts?.find(c => c.id === conversation.contact_id);
          
          if (contact) {
            // Count total conversations for this contact
            const conversationsResponse = await apiClient.getConversations(workspace.id);
            const totalConversations = conversationsResponse.conversations?.filter(c => c.contact_id === conversation.contact_id) || [];

            setCustomerDetails({
              id: contact.id,
              name: contact.name,
              email: contact.email,
              phone: contact.phone,
              total_conversations: totalConversations?.length || 0,
              last_activity: new Date(contact.updated_at).toLocaleString(),
              tags: contact.tags,
              status: contact.status
            });
          } else {
            // Anonymous user
            setCustomerDetails({
              name: cleanAnonymousUserName(conversation.customer_name),
              email: conversation.customer_email,
              total_conversations: 1,
              last_activity: conversation.timestamp
            });
          }
        } catch (error) {
          console.error('Error fetching customer details:', error);
          // Set anonymous user details as fallback
          setCustomerDetails({
            name: cleanAnonymousUserName(conversation.customer_name),
            email: conversation.customer_email,
            total_conversations: 1,
            last_activity: conversation.timestamp
          });
        }
      } else {
        // Anonymous user
        setCustomerDetails({
          name: cleanAnonymousUserName(conversation.customer_name),
          email: conversation.customer_email,
          total_conversations: 1,
          last_activity: conversation.timestamp
        });
      }

    } catch (err) {
      console.error('Error fetching conversation messages:', err);
      setError('Failed to load conversation details');
    }
  };

  const selectConversation = useCallback((conversation: InboxConversation) => {
    setSelectedConversation(conversation);
    fetchConversationMessages(conversation);
  }, [workspace?.id]);

  const selectConversationByThreadId = useCallback((threadId: string) => {
    const conversation = conversations.find(conv => conv.thread_id === threadId);
    if (conversation) {
      setSelectedConversation(conversation);
      fetchConversationMessages(conversation);
    }
  }, [conversations, workspace?.id]);

  // For now, we'll remove realtime functionality since the new backend doesn't support it yet
  // TODO: Implement realtime functionality in the new backend

  useEffect(() => {
    fetchConversations();
  }, [workspace?.id]);

  return {
    conversations,
    selectedConversation,
    messages,
    customerDetails,
    loading,
    error,
    selectConversation,
    selectConversationByThreadId,
    refreshConversations: fetchConversations
  };
};