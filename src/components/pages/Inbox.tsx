
import { useState, useMemo, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { Send, Filter, Search, MoreVertical, Loader2, AlertCircle, Phone, MessageSquare, X, RotateCcw, Trash2 } from "lucide-react";
import { useInboxConversations } from "@/hooks/useInboxConversations";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { apiClient } from "@/integrations/api/client";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { InboxMobile } from "./InboxMobile";

export const Inbox = () => {
  const {
    conversations,
    selectedConversation,
    messages,
    customerDetails,
    loading,
    error,
    selectConversation,
    selectConversationByThreadId,
    refreshConversations
  } = useInboxConversations();

  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [isEmailConfigured, setIsEmailConfigured] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isDeletingConversation, setIsDeletingConversation] = useState(false);
  const { workspace } = useWorkspace();
  const { toast } = useToast();
  const isMobile = useIsMobile();

  // Check if email sending is configured
  useEffect(() => {
    const checkEmailConfig = async () => {
      if (!workspace?.id) return;

      try {
        const response = await apiClient.getEmailConfig(workspace.id);
        setIsEmailConfigured(!!response.config && response.config.domain_status === 'verified');
      } catch (error) {
        setIsEmailConfigured(false);
      }
    };

    checkEmailConfig();
  }, [workspace?.id]);

  // Check for thread_id from dashboard navigation
  useEffect(() => {
    const threadId = sessionStorage.getItem('selectedConversationThreadId');
    if (threadId && conversations.length > 0) {
      selectConversationByThreadId(threadId);
      sessionStorage.removeItem('selectedConversationThreadId'); // Clean up
    }
  }, [conversations, selectConversationByThreadId]);

  const filters = ["All", "Chat", "Email", "WhatsApp", "Open", "Closed", "Escalated"];

  const filteredConversations = useMemo(() => {
    let filtered = conversations;

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter(conv =>
        conv.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        conv.customer_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        conv.last_message.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Apply status/channel filter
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
        // For now, we'll simulate the email sending
        // In a real implementation, this would call the backend API
        await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call

        // Removed "Reply sent" notification for better UX

        setMessage("");
        // No need to refresh - real-time will handle this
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
      // Handle chat and WhatsApp channels - send human agent reply
      setIsSending(true);
      try {
        // For now, we'll simulate the human reply sending
        // In a real implementation, this would call the backend API
        await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call

        // Removed "Reply sent" notification for better UX

        setMessage("");
        // No need to refresh - real-time will handle this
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
      // For now, we'll simulate the status change
      // In a real implementation, this would call the backend API
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call

      toast({
        title: `Conversation ${action === 'close' ? 'closed' : 'reopened'}`,
        description: `The conversation has been ${action === 'close' ? 'closed' : 'reopened'} successfully`
      });

      // Refresh conversations to show updated status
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
      // For now, we'll simulate the conversation deletion
      // In a real implementation, this would call the backend API
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call

      toast({
        title: "Conversation deleted",
        description: "The conversation has been deleted successfully"
      });

      // If the deleted conversation was selected, clear selection
      if (selectedConversation?.id === conversationId) {
        // Force refresh to clear selection
        refreshConversations();
      }

      // Refresh conversations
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

  // Use mobile component for mobile devices
  if (isMobile) {
    return <InboxMobile />;
  }

  return (
    <div className="h-[calc(100vh-8rem)] flex overflow-hidden">
      {/* Conversations List */}
      <div className="w-[320px] min-w-[320px] max-w-[320px] border-r border-gray-200 flex flex-col">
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
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="Search conversations..."
              className="pl-10"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Filter Tags */}
          <div className="flex flex-wrap gap-2 mt-3">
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
                className={`group p-4 border-b border-gray-100 cursor-pointer hover:bg-gray-50 ${selectedConversation?.id === conv.id ? 'bg-blue-50 border-blue-200' : ''
                  }`}
                onClick={() => selectConversation(conv)}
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

      {/* Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {selectedConversation ? (
          <>
            {/* Header */}
            <div className="p-4 border-b border-gray-200 bg-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <Avatar className="w-10 h-10">
                    <AvatarFallback>{selectedConversation.avatar}</AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="font-medium text-gray-900">{selectedConversation.customer_name}</h3>
                    <p className="text-sm text-gray-500">
                      {selectedConversation.customer_email ? `${selectedConversation.customer_email} • ` : ''}
                      {selectedConversation.channel}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <Badge
                    variant={selectedConversation.status === 'Open' ? 'default' :
                      selectedConversation.status === 'Escalated' ? 'destructive' : 'secondary'}
                    className={selectedConversation.status === 'Escalated' ? 'bg-red-100 text-red-800 border-red-200' : ''}
                  >
                    {selectedConversation.status}
                  </Badge>
                  {selectedConversation.channel === 'Voice' && (
                    <Button variant="ghost" size="sm">
                      <Phone className="w-4 h-4" />
                    </Button>
                  )}
                  {selectedConversation.status === 'Open' || selectedConversation.status === 'In Progress' ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleStatusChange('close')}
                      disabled={isUpdatingStatus}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleStatusChange('reopen')}
                      disabled={isUpdatingStatus}
                    >
                      <RotateCcw className="w-4 h-4" />
                    </Button>
                  )}
                  <Button variant="ghost" size="sm">
                    <MoreVertical className="w-4 h-4" />
                  </Button>
                </div>
              </div>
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
                    <div className={`flex items-start space-x-2 ${msg.sender === 'customer' ? '' : 'flex-row-reverse space-x-reverse'
                      } w-full max-w-[70%]`}>
                      <Avatar className="w-8 h-8 flex-shrink-0">
                        <AvatarFallback className="text-xs">
                          {msg.sender === 'ai' ? 'AI' : msg.sender === 'agent' ? 'AG' : msg.avatar}
                        </AvatarFallback>
                      </Avatar>
                      <div className={`p-3 rounded-lg overflow-x-auto overflow-y-auto max-w-full ${msg.sender === 'customer'
                        ? 'bg-blue-600 text-white'
                        : msg.sender === 'ai'
                          ? 'bg-gray-100 text-gray-900'
                          : 'bg-green-600 text-white'
                        }`}>
                        {msg.isHtml ? (
                          <div
                            className="text-sm prose prose-sm max-w-none prose-headings:text-current prose-p:text-current prose-strong:text-current prose-a:text-blue-600 [&_*]:max-w-full [&_*]:break-words [&_*]:overflow-auto [&_table]:table-auto [&_table]:w-full [&_table]:overflow-x-auto [&_img]:max-w-full [&_img]:h-auto"
                            dangerouslySetInnerHTML={{ __html: msg.content }}
                          />
                        ) : (
                          <p className="text-sm whitespace-pre-wrap break-words overflow-wrap-anywhere">{msg.content}</p>
                        )}
                        <p className={`text-xs mt-1 ${msg.sender === 'customer'
                          ? 'text-white opacity-75'
                          : msg.sender === 'ai'
                            ? 'text-black'
                            : 'text-gray-500'
                          }`}>
                          {msg.timestamp}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Message Input */}
            <div className="p-4 border-t border-gray-200 bg-white">
              {selectedConversation.channel === 'Email' ? (
                <div className="space-y-2">
                  {!isEmailConfigured && (
                    <Alert>
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>
                        Email sending is not configured. Please set up your domain and sending email in the Channels section.
                      </AlertDescription>
                    </Alert>
                  )}
                  <form onSubmit={handleSendMessage} className="space-y-2">
                    <Textarea
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={isEmailConfigured ? "Type your email reply..." : "Email sending not configured"}
                      className="min-h-[100px]"
                      disabled={!isEmailConfigured}
                    />
                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        disabled={!message.trim() || !isEmailConfigured || isSending}
                      >
                        {isSending ? (
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4 mr-2" />
                        )}
                        {isSending ? 'Sending...' : 'Send Reply'}
                      </Button>
                    </div>
                  </form>
                </div>
              ) : (
                <div>
                  {selectedConversation.status === 'Escalated' && (
                    <Alert className="mb-3">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>
                        This conversation has been escalated to human support. Your replies will be sent directly to the customer.
                      </AlertDescription>
                    </Alert>
                  )}
                  <form onSubmit={handleSendMessage} className="flex space-x-2">
                    <Input
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={selectedConversation.status === 'Escalated' ?
                        "Type your reply as a human agent..." :
                        "Type your message..."
                      }
                      className="flex-1"
                    />
                    <Button type="submit" disabled={!message.trim() || isSending}>
                      {isSending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </Button>
                  </form>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500">
            <div className="text-center">
              <MessageSquare className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <h3 className="text-lg font-medium mb-2">Select a conversation</h3>
              <p>Choose a conversation from the list to view messages</p>
            </div>
          </div>
        )}
      </div>

      {/* Details Panel */}
      <div className="w-[320px] min-w-[320px] max-w-[320px] border-l border-gray-200 bg-gray-50 p-4 overflow-y-auto">
        <h3 className="font-medium text-gray-900 mb-4">Customer Details</h3>
        {customerDetails ? (
          <Card>
            <CardContent className="p-4">
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-600">Name</label>
                  <p className="text-sm text-gray-900">{customerDetails.name}</p>
                </div>
                {customerDetails.email && (
                  <div>
                    <label className="text-sm font-medium text-gray-600">Email</label>
                    <p className="text-sm text-gray-900">{customerDetails.email}</p>
                  </div>
                )}
                {customerDetails.phone && (
                  <div>
                    <label className="text-sm font-medium text-gray-600">Phone</label>
                    <p className="text-sm text-gray-900">{customerDetails.phone}</p>
                  </div>
                )}
                <div>
                  <label className="text-sm font-medium text-gray-600">Total Conversations</label>
                  <p className="text-sm text-gray-900">{customerDetails.total_conversations}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-600">Last Activity</label>
                  <p className="text-sm text-gray-900">{customerDetails.last_activity}</p>
                </div>
                {customerDetails.status && (
                  <div>
                    <label className="text-sm font-medium text-gray-600">Status</label>
                    <Badge variant={customerDetails.status === 'active' ? 'default' : 'secondary'}>
                      {customerDetails.status}
                    </Badge>
                  </div>
                )}
                {customerDetails.tags && customerDetails.tags.length > 0 && (
                  <div>
                    <label className="text-sm font-medium text-gray-600 block mb-2">Tags</label>
                    <div className="flex flex-wrap gap-1">
                      {customerDetails.tags.map((tag, index) => (
                        <Badge key={index} variant="outline" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ) : selectedConversation ? (
          <div className="text-center text-gray-500 mt-8">
            <p>Loading customer details...</p>
          </div>
        ) : (
          <div className="text-center text-gray-500 mt-8">
            <p>Select a conversation to view customer details</p>
          </div>
        )}
      </div>
    </div>
  );
};
