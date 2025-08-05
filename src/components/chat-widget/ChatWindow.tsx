import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Send, X, Minimize2 } from "lucide-react";
import { apiClient } from "@/integrations/api/client";

interface Message {
  id: string;
  sender: 'user' | 'ai' | 'agent';
  content: string;
  timestamp: string;
  isEscalated?: boolean;
}

interface ChatWindowProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId?: string;
}

export const ChatWindow = ({ isOpen, onClose, workspaceId }: ChatWindowProps) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'initial-1',
      sender: 'ai',
      content: 'Hello! I\'m here to help. How can I assist you today?',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [isEscalated, setIsEscalated] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // For now, we'll remove realtime functionality since the new backend doesn't support it yet
  // TODO: Implement realtime functionality in the new backend

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || !workspaceId) return;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      sender: 'user',
      content: inputMessage,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMessage]);
    const currentMessage = inputMessage;
    setInputMessage('');
    setIsLoading(true);

    try {
      // For now, we'll simulate the chat functionality
      // In a real implementation, this would call the backend API
      await new Promise(resolve => setTimeout(resolve, 2000)); // Simulate API call

      // Simulate AI response
      const simulatedResponse = `This is a simulated AI response to: "${currentMessage}". In a real implementation, this would be processed by the AI assistant.`;

      // Clean up the response text - remove source citations and preserve formatting
      const cleanedResponse = simulatedResponse
        .replace(/【\d+:\d+†[^】]*】/g, '') // Remove source citations like 【4:0†source】
        .trim();

      const aiResponse: Message = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        content: cleanedResponse,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      
      setMessages(prev => [...prev, aiResponse]);
    } catch (error) {
      console.error('Error sending message:', error);
      const errorResponse: Message = {
        id: `error-${Date.now()}`,
        sender: 'ai',
        content: 'Sorry, I\'m having trouble connecting right now. Please try again later.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, errorResponse]);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50">
      <Card className="w-80 h-96 flex flex-col shadow-xl animate-scale-in">
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
          <CardTitle className="flex items-center space-x-2 text-sm">
            <Avatar className="w-6 h-6">
              <AvatarFallback className={`text-xs text-white ${isEscalated ? 'bg-green-600' : 'bg-blue-600'}`}>
                {isEscalated ? 'AG' : 'AI'}
              </AvatarFallback>
            </Avatar>
            <span>{isEscalated ? 'Human Agent' : 'Support Assistant'}</span>
          </CardTitle>
          <div className="flex items-center space-x-1">
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onClose}>
              <Minimize2 className="h-3 w-3" />
            </Button>
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onClose}>
              <X className="h-3 w-3" />
            </Button>
          </div>
        </CardHeader>
        
        {/* Messages */}
        <CardContent className="flex-1 overflow-y-auto p-3 space-y-3">
          {messages.map((message) => (
            <div 
              key={message.id} 
              className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`flex items-start space-x-2 max-w-[240px] ${
                message.sender === 'user' ? 'flex-row-reverse space-x-reverse' : ''
              }`}>
                <Avatar className="w-6 h-6">
                  <AvatarFallback className={`text-xs ${
                    message.sender === 'user' ? 'bg-gray-600' : 
                    message.sender === 'agent' ? 'bg-green-600' : 'bg-blue-600'
                  } text-white`}>
                    {message.sender === 'user' ? 'U' : message.sender === 'agent' ? 'AG' : 'AI'}
                  </AvatarFallback>
                </Avatar>
                <div className={`p-2 rounded-lg ${
                  message.sender === 'user' 
                    ? 'bg-blue-600 text-white' 
                    : message.sender === 'agent'
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-100 text-gray-900'
                }`}>
                  <div className="text-xs whitespace-pre-wrap">{message.content}</div>
                  <p className={`text-xs mt-1 opacity-70`}>
                    {message.timestamp}
                  </p>
                </div>
              </div>
            </div>
          ))}
          
          {isLoading && (
            <div className="flex justify-start">
              <div className="flex items-start space-x-2">
                <Avatar className="w-6 h-6">
                  <AvatarFallback className={`text-xs text-white ${isEscalated ? 'bg-green-600' : 'bg-blue-600'}`}>
                    {isEscalated ? 'AG' : 'AI'}
                  </AvatarFallback>
                </Avatar>
                <div className="bg-gray-100 p-2 rounded-lg">
                  <div className="flex space-x-1">
                    <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                    <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  </div>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </CardContent>
        
        {/* Input */}
        <div className="border-t p-3">
          {isEscalated && (
            <div className="mb-2 p-2 bg-green-50 border border-green-200 rounded text-xs text-green-800">
              🟢 Connected to human agent
            </div>
          )}
          <form onSubmit={handleSendMessage} className="flex space-x-2">
            <Input
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder={isEscalated ? "Message human agent..." : "Type your message..."}
              className="flex-1 text-sm"
              disabled={isLoading}
            />
            <Button type="submit" size="sm" disabled={!inputMessage.trim() || isLoading}>
              <Send className="w-3 h-3" />
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
};