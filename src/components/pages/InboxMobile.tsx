import { useState, useMemo, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { Send, Filter, Search, MoreVertical, Loader2, AlertCircle, Phone, MessageSquare, X, RotateCcw, Trash2, ArrowLeft } from "lucide-react";
import { useInboxConversations } from "@/hooks/useInboxConversations";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";

export const InboxMobile = () => {
  const {
    conversations,
    selectedConversation,
    messages,
    customerDetails,
    loading,
    error,
    selectConversation,
    refreshConversations
  } = useInboxConversations();

  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [isEmailConfigured, setIsEmailConfigured] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isDeletingConversation, setIsDeletingConversation] = useState(false);
  const [showConversations, setShowConversations] = useState(true);
  const { workspace } = useWorkspace();
  const { toast } = useToast();
  const isMobile = useIsMobile();

  // Check if email sending is configured
  useEffect(() => {
    const checkEmailConfig = async () => {
      if (!workspace?.id) return;

      try {
        const { data, error } = await supabase
          .from('workspace_email_sending_configs')
          .select('*')
          .eq('workspace_id', workspace.id)
          .eq('domain_status', 'verified')
          .eq('sender_verified', true)
          .single();

        setIsEmailConfigured(!!data && !error);
      } catch (error) {
        setIsEmailConfigured(false);
      }
    };

    checkEmailConfig();
  }, [workspace?.id]);

  const filters = ["All", "Chat", "Email", "WhatsApp", "Open", "Closed", "Escalated"];

  const filteredConversations = useMemo(() => {
    let filtered = conversations;

    if (searchTerm) {
      filtered = filtered.filter(conv => 
        conv.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        conv.customer_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        conv.last_message.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (filter !== "All") {
      filtered = filtered.filter(conv => 
        conv.channel === filter || conv.status === filter
      );
    }

    return filtered;
  }, [conversations, searchTerm, filter]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !selectedConversation || !workspace?.id) return;

    if (selectedConversation.channel === 'Email') {
      if (!isEmailConfigured) {
        toast({
          title: "Email not configured",
          description: "Please configure email sending in the Channels section first",
          variant: "destructive"
        });
        return;
      }

      if (!customerDetails?.email) {
        toast({
          title: "No email address",
          description: "Customer email address not found",
          variant: "destructive"
        });
        return;
      }

      setIsSending(true);
      try {
        const { error } = await supabase.functions.invoke('send-email-reply', {
          body: {
            workspace_id: workspace.id,
            contact_id: selectedConversation.contact_id,
            reply_content: message,
            original_subject: messages.find(m => m.sender === 'customer')?.content?.split('\n')[0] || 'Support Request',
            to_email: customerDetails.email,
            to_name: customerDetails.name
          }
        });

        if (error) throw error;
        setMessage("");
      } catch (error) {
        console.error('Error sending email reply:', error);
        toast({
          title: "Failed to send reply",
          description: "There was an error sending your email reply",
          variant: "destructive"
        });
      } finally {
        setIsSending(false);
      }
    } else {
      setIsSending(true);
      try {
        const { error } = await supabase.functions.invoke('send-human-reply', {
          body: {
            thread_id: selectedConversation.thread_id,
            workspace_id: workspace.id,
            message: message,
            interaction_type: selectedConversation.interaction_type
          }
        });

        if (error) throw error;
        setMessage("");
      } catch (error) {
        console.error('Error sending human reply:', error);
        toast({
          title: "Failed to send reply",
          description: "There was an error sending your message",
          variant: "destructive"
        });
      } finally {
        setIsSending(false);
      }
    }
  };

  const handleStatusChange = async (action: 'close' | 'reopen') => {
    if (!selectedConversation || !workspace?.id) return;

    setIsUpdatingStatus(true);
    try {
      const { error } = await supabase.functions.invoke('manage-conversation-status', {
        body: {
          action: action === 'close' ? 'manual_close' : 'manual_reopen',
          conversation_id: selectedConversation.id,
          workspace_id: workspace.id
        }
      });

      if (error) throw error;

      toast({
        title: `Conversation ${action === 'close' ? 'closed' : 'reopened'}`,
        description: `The conversation has been ${action === 'close' ? 'closed' : 'reopened'} successfully`
      });

      refreshConversations();
    } catch (error) {
      console.error(`Error ${action}ing conversation:`, error);
      toast({
        title: `Failed to ${action} conversation`,
        description: `There was an error ${action}ing the conversation`,
        variant: "destructive"
      });
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleDeleteConversation = async (conversationId: string) => {
    if (!workspace?.id || workspace.userRole !== 'admin') return;

    setIsDeletingConversation(true);
    try {
      let query = supabase
        .from('contact_interactions')
        .delete()
        .eq('workspace_id', workspace.id);

      if (conversationId.startsWith('thread_')) {
        query = query.eq('thread_id', conversationId);
      } else {
        query = query.eq('contact_id', conversationId);
      }

      const { error } = await query;

      if (error) throw error;

      toast({
        title: "Conversation deleted",
        description: "The conversation has been deleted successfully"
      });

      if (selectedConversation?.id === conversationId) {
        refreshConversations();
        setShowConversations(true);
      }

      refreshConversations();
    } catch (error) {
      console.error('Error deleting conversation:', error);
      toast({
        title: "Failed to delete conversation",
        description: "There was an error deleting the conversation",
        variant: "destructive"
      });
    } finally {
      setIsDeletingConversation(false);
    }
  };

  if (loading) {
    return (
      <div className="h-[calc(100vh-8rem)] flex items-center justify-center">
        <div className="flex items-center space-x-2">
          <Loader2 className="w-6 h-6 animate-spin" />
          <span>Loading conversations...</span>
        </div>
      </div>
    );
  }

  // Mobile: Show either conversations list or chat
  if (isMobile) {
    if (!showConversations && selectedConversation) {
      // Show chat view
      return (
        <div className="h-[calc(100vh-8rem)] flex flex-col">
          {/* Header */}
          <div className="p-4 border-b border-gray-200 bg-white flex items-center space-x-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowConversations(true)}
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <Avatar className="w-8 h-8">
              <AvatarFallback>{selectedConversation.avatar}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-gray-900 truncate">{selectedConversation.customer_name}</h3>
              <p className="text-sm text-gray-500 truncate">
                {selectedConversation.customer_email ? `${selectedConversation.customer_email} • ` : ''}
                {selectedConversation.channel}
              </p>
            </div>
            <Badge 
              variant={selectedConversation.status === 'Open' ? 'default' : 
                      selectedConversation.status === 'Escalated' ? 'destructive' : 'secondary'}
              className={selectedConversation.status === 'Escalated' ? 'bg-red-100 text-red-800 border-red-200' : ''}
            >
              {selectedConversation.status}
            </Badge>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 ? (
              <div className="text-center text-gray-500 mt-8">
                <p>No messages in this conversation yet</p>
              </div>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className={`flex ${msg.sender === 'customer' ? 'justify-start' : 'justify-end'}`}>
                  <div className={`flex items-start space-x-2 ${
                    msg.sender === 'customer' ? '' : 'flex-row-reverse space-x-reverse'
                  } w-full max-w-[85%]`}>
                    <Avatar className="w-8 h-8 flex-shrink-0">
                      <AvatarFallback className="text-xs">
                        {msg.sender === 'ai' ? 'AI' : msg.sender === 'agent' ? 'AG' : msg.avatar}
                      </AvatarFallback>
                    </Avatar>
                    <div className={`p-3 rounded-lg overflow-hidden ${
                      msg.sender === 'customer' 
                        ? 'bg-blue-600 text-white' 
                        : msg.sender === 'ai'
                        ? 'bg-gray-100 text-gray-900'
                        : 'bg-green-600 text-white'
                    }`}>
                      {msg.isHtml ? (
                        <div 
                          className="text-sm prose prose-sm max-w-none prose-headings:text-current prose-p:text-current prose-strong:text-current prose-a:text-blue-600 [&_*]:max-w-full [&_*]:break-words"
                          dangerouslySetInnerHTML={{ __html: msg.content }}
                        />
                      ) : (
                        <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                      )}
                      <p className="text-xs mt-2 opacity-75">
                        {new Date(msg.timestamp).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Reply Form */}
          <form onSubmit={handleSendMessage} className="p-4 border-t border-gray-200 bg-white">
            <div className="flex items-end space-x-2">
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Type your reply..."
                className="flex-1 min-h-[40px] max-h-32 resize-none"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage(e);
                  }
                }}
              />
              <Button type="submit" disabled={!message.trim() || isSending} size="icon">
                {isSending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </Button>
            </div>
          </form>
        </div>
      );
    }

    // Show conversations list
    return (
      <div className="h-[calc(100vh-8rem)] flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Conversations ({filteredConversations.length})</h2>
            <Button variant="outline" size="sm" onClick={refreshConversations}>
              <Filter className="w-4 h-4 mr-2" />
              Refresh
            </Button>
          </div>
          
          {error && (
            <Alert className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          
          {/* Search */}
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input 
              placeholder="Search conversations..." 
              className="pl-10" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          
          {/* Filter Tags */}
          <div className="flex flex-wrap gap-2">
            {filters.map((f) => (
              <Button
                key={f}
                variant={filter === f ? "default" : "outline"}
                size="sm"
                onClick={() => setFilter(f)}
                className="h-7 text-xs"
              >
                {f}
              </Button>
            ))}
          </div>
        </div>

        {/* Conversations */}
        <div className="flex-1 overflow-y-auto">
          {filteredConversations.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No conversations found</p>
            </div>
          ) : (
            filteredConversations.map((conv) => (
              <div
                key={conv.id}
                className="group p-4 border-b border-gray-100 cursor-pointer hover:bg-gray-50"
                onClick={() => {
                  selectConversation(conv);
                  setShowConversations(false);
                }}
              >
                <div className="flex items-start space-x-3">
                  <Avatar className="w-10 h-10">
                    <AvatarFallback className="text-sm">{conv.avatar}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium text-gray-900 truncate">{conv.customer_name}</h4>
                      <span className="text-xs text-gray-500">{new Date(conv.timestamp).toLocaleDateString()}</span>
                    </div>
                    <div className="flex items-center space-x-2 mt-1">
                      <Badge variant="outline" className="text-xs">
                        {conv.channel}
                      </Badge>
                      <Badge 
                        variant={conv.status === 'Open' ? 'default' : 
                                conv.status === 'In Progress' ? 'secondary' : 
                                conv.status === 'Escalated' ? 'destructive' : 'outline'}
                        className={`text-xs ${conv.status === 'Escalated' ? 'bg-red-100 text-red-800 border-red-200' : ''}`}
                      >
                        {conv.status}
                      </Badge>
                      {conv.unread && (
                        <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                      )}
                    </div>
                    <p className="text-sm text-gray-600 mt-1 truncate">{conv.last_message}</p>
                  </div>
                  {workspace?.userRole === 'admin' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteConversation(conv.id);
                      }}
                      disabled={isDeletingConversation}
                      className="opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // Desktop view - return null as this component is only for mobile
  return null;
};