"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { MessageSquare, X, Loader2 } from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { PageType } from "@/pages/Index";
import ReactMarkdown from "react-markdown";
import { v4 as uuidv4 } from 'uuid';

const API_URL = "http://localhost:8001/chat";

interface AIChatAssistantProps {
  onPageChange: (page: PageType) => void;
}

interface Message {
  role: string;
  content?: string;
  type?: string;
  template_type?: string;
  target?: string;
  button_text?: string;
  // For template messages
  text?: string;
  buttons?: Array<{
    type: string;
    text: string;
    value: string;
  }>;
  timestamp?: string;
}

export default function AIChatAssistant({ onPageChange }: AIChatAssistantProps) {
  const { workspace } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [nextClickCount, setNextClickCount] = useState(0);

  // Session management
  const defaultMessage = {
    role: "assistant",
    content: "Hey there! I'm your Customer Support Team at Adya.ai. How can I help you today?",
    type: "message",
  };

  // Load sessions from localStorage
  const getStoredSessions = () => {
    try {
      const data = localStorage.getItem("adya_chat_sessions");
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  };

  const [sessions, setSessions] = useState(() => getStoredSessions());
  const [currentSessionId, setCurrentSessionId] = useState(() => {
    const stored = getStoredSessions();
    return stored.length > 0 ? stored[stored.length - 1].id : uuidv4();
  });

  // Get messages for current session
  const currentSession = sessions.find(s => s.id === currentSessionId);
  const [messages, setMessages] = useState(() => currentSession ? currentSession.messages : [defaultMessage]);

  // Sync sessions/messages to localStorage
  useEffect(() => {
    // Update sessions with current messages
    setSessions(prevSessions => {
      const others = prevSessions.filter(s => s.id !== currentSessionId);
      const updated = [...others, { id: currentSessionId, messages }];
      localStorage.setItem("adya_chat_sessions", JSON.stringify(updated));
      return updated;
    });
  }, [messages, currentSessionId]);

  // When switching session, update messages
  useEffect(() => {
    const session = sessions.find(s => s.id === currentSessionId);
    setMessages(session ? session.messages : [defaultMessage]);
  }, [currentSessionId]);

  // New Chat handler
  const handleNewChat = () => {
    const newId = uuidv4();
    setCurrentSessionId(newId);
    setMessages([defaultMessage]);
    setNextClickCount(0);
  };

  // Session picker UI
  const renderSessionPicker = () => (
    <div className="flex items-center gap-2 mb-2">
      <select
        className="border rounded px-2 py-1 text-sm"
        value={currentSessionId}
        onChange={e => setCurrentSessionId(e.target.value)}
      >
        {sessions.map((s) => {
          // Find the first user message in the session
          const firstUserMsg = s.messages.find((m: Message) => m.role === 'user');
          return (
            <option key={s.id} value={s.id}>
              {firstUserMsg ? firstUserMsg.content?.slice(0, 40) : 'New Chat'}
            </option>
          );
        })}
      </select>
      <Button size="sm" variant="outline" onClick={handleNewChat}>New Chat</Button>
    </div>
  );

  const handleDefaultButtonClick = (page: PageType) => {
    onPageChange(page);
    // setOpen(false); // Removed to keep chat open after navigation
  };

  const mapTargetToPage = (target: string): PageType | undefined => {
    const map: Record<string, PageType> = {
      knowledge_base: "knowledge-base",
      contacts: "contacts",
      ai_agent: "ai-agent",
      dashboard: "dashboard",
      inbox: "inbox",
      settings: "settings",
      channels: "channels",
      workflows: "workflows",
      superadmin: "superadmin",
      playground: "playground",
      chat: "channels",
      email: "channels",
      whatsapp: "channels",
    };
    return map[target];
  };

  // Helper to get current ISO timestamp
  const getTimestamp = () => new Date().toISOString();

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    if (!workspace?.id) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Workspace not loaded. Please try again later.",
          timestamp: getTimestamp(),
        },
      ]);
      return;
    }

    const userMessage: Message = { role: "user", content: input, timestamp: getTimestamp() };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      // Build conversation_history
      const conversation_history = [...messages, userMessage]
        .filter(m => m.role && m.content)
        .map(m => ({ role: m.role, content: m.content, timestamp: m.timestamp || getTimestamp() }));
      const payload = {
        message: input,
        workspace_id: workspace.id,
        conversation_history,
        context: { foo: "bar" },
      };
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      // Handle new template structure with components
      if (data.type === 'template' && data.components) {
        const { body, buttons } = data.components;
        setMessages(prev => [
          ...prev,
          {
            role: 'assistant',
            type: 'template',
            text: body?.text || '',
            buttons: buttons || []
          }
        ]);
        return;
      }
      // Handle plain text
      if (data.type === 'text') {
        setMessages(prev => [
          ...prev,
          { role: 'assistant', type: 'text', content: data.content }
        ]);
        return;
      }
      // Fallback
      setMessages(prev => [
        ...prev,
        { role: 'assistant', type: 'text', content: data.response || 'No response from server.' }
      ]);
    } catch (err) {
      console.error("Error:", err);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Server not reachable. Please try again later.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  // Helper to send a custom query as if user typed it
  const handleSendWithCustomInput = async (customInput: string) => {
    if (!customInput.trim() || isLoading) return;

    if (!workspace?.id) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Workspace not loaded. Please try again later.",
          timestamp: getTimestamp(),
        },
      ]);
      return;
    }

    const userMessage: Message = { role: "user", content: customInput, timestamp: getTimestamp() };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      // Build conversation_history
      const conversation_history = [...messages, userMessage]
        .filter(m => m.role && m.content)
        .map(m => ({ role: m.role, content: m.content, timestamp: m.timestamp || getTimestamp() }));
      const payload = {
        message: customInput,
        workspace_id: workspace.id,
        conversation_history,
        context: { foo: "bar" },
      };
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (data.type === 'template' && data.components) {
        const { body, buttons } = data.components;
        setMessages(prev => [
          ...prev,
          {
            role: 'assistant',
            type: 'template',
            text: body?.text || '',
            buttons: buttons || []
          }
        ]);
        return;
      }
      if (data.type === 'text') {
        setMessages(prev => [
          ...prev,
          { role: 'assistant', type: 'text', content: data.content }
        ]);
        return;
      }
      setMessages(prev => [
        ...prev,
        { role: 'assistant', type: 'text', content: data.response || 'No response from server.' }
      ]);
    } catch (err) {
      console.error("Error:", err);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Server not reachable. Please try again later.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  // Sidebar for chat history
  const renderHistorySidebar = () => (
    <div
      className="fixed bottom-4 right-4 sm:bottom-8 sm:right-8 w-[98vw] max-w-[420px] h-[70vh] max-h-[540px] z-[60] bg-white border shadow-2xl flex flex-col"
      style={{ borderRadius: 16 }}
    >
      <div className="flex items-center justify-between p-3 border-b">
        <span className="font-semibold text-base">Chat History</span>
        <Button size="icon" variant="ghost" onClick={() => setShowHistory(false)}>
          <X size={20} />
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {sessions.length === 0 && <div className="text-sm text-gray-500">No chats yet.</div>}
        {sessions
          .filter((s) => s.messages.some((m: Message) => m.role === 'user'))
          .map((s) => {
            const firstUserMsg = s.messages.find((m: Message) => m.role === 'user');
            // Get timestamp of first user message
            let firstTimestamp = firstUserMsg?.timestamp;
            let formattedTimestamp = '';
            if (firstTimestamp) {
              const date = new Date(firstTimestamp);
              formattedTimestamp = date.toLocaleString();
            }
            return (
              <div
                key={s.id}
                className={`cursor-pointer px-3 py-2 rounded hover:bg-gray-100 text-sm ${s.id === currentSessionId ? 'bg-gray-200 font-semibold' : ''}`}
                onClick={() => {
                  setCurrentSessionId(s.id);
                  setShowHistory(false);
                }}
                title={firstUserMsg ? firstUserMsg.content : 'New Chat'}
              >
                <div className="flex flex-col">
                  <span>{firstUserMsg ? firstUserMsg.content?.slice(0, 40) : 'New Chat'}</span>
                  {formattedTimestamp && (
                    <span className="text-xs text-gray-400 mt-1">{formattedTimestamp}</span>
                  )}
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );

  // Top bar with New Chat and Chat History
  const renderTopBar = () => (
    <div className="sticky top-0 z-10 bg-white p-2 border-b flex items-center gap-2">
      <Button size="sm" variant="outline" onClick={handleNewChat}>New Chat</Button>
      <Button size="sm" variant="outline" onClick={() => setShowHistory(true)}>Chat History</Button>
    </div>
  );

  return (
    <>
      {open ? (
        <Card className="fixed bottom-4 right-4 sm:bottom-8 sm:right-8 w-[98vw] max-w-[420px] h-[70vh] max-h-[540px] z-50 shadow-2xl flex flex-col border border-gray-300 bg-white">
          {renderTopBar()}
          {showHistory && renderHistorySidebar()}
          <CardHeader className="relative flex items-center justify-between p-3 sm:p-4">
            <CardTitle className="text-base sm:text-lg">AI Assistant</CardTitle>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setOpen(false)}
              className="absolute top-2 right-2"
            >
              <X size={20} />
            </Button>
          </CardHeader>

          <CardContent className="flex-1 overflow-y-auto space-y-3 sm:space-y-4 p-3 sm:p-4">
            {messages.map((msg, i) => {
              console.log('Rendering message:', msg); // Debug log
              const isUser = msg.role === "user";
              const isRedirectTemplate =
                msg.type === "template" && msg.template_type === "redirect" && msg.target;

              // Render the message bubble
              const messageBubble = (
                <div
                  key={i}
                  className={`px-4 py-2 text-sm rounded-2xl shadow-sm break-words whitespace-pre-line ${msg.role === "user"
                    ? "bg-blue-600 text-white ml-auto max-w-[50%]"
                    : "bg-white text-gray-800 mr-auto max-w-[80%] border"
                    }`}
                >
                  {/* Render assistant response */}
                  {(msg.type === 'text' || msg.type === 'message') && <ReactMarkdown>{msg.content}</ReactMarkdown>}
                  {msg.type === 'template' && (
                    <>
                      <ReactMarkdown>{msg.text}</ReactMarkdown>
                      {msg.buttons && msg.buttons.length > 0 && (
                        <div className="flex flex-col space-y-2 mt-2">
                          {msg.buttons.map((btn, idx) => (
                            <Button
                              key={idx}
                              size="sm"
                              onClick={() => {
                                if (btn.type === 'navigate') {
                                  const page = mapTargetToPage(btn.value);
                                  if (page) {
                                    onPageChange(page);
                                    // setOpen(false); // Removed to keep chat open after navigation
                                  }
                                }
                              }}
                            >
                              {btn.text}
                            </Button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                  {/* Render user message as plain text */}
                  {msg.role === 'user' && msg.content}
                  {/* Redirect Template Button */}
                  {!isUser && isRedirectTemplate && (
                    <Button
                      className="mt-3 w-full"
                      size="sm"
                      onClick={() => {
                        const page = mapTargetToPage(msg.target!);
                        if (page) {
                          onPageChange(page);
                          // setOpen(false); // Removed to keep chat open after navigation
                        }
                      }}
                    >
                      {msg.button_text || "Go to " + msg.target.replace(/_/g, " ")}
                    </Button>
                  )}
                </div>
              );

              // For the first assistant message, render the message bubble and then the buttons below it
              if (i === 0 && !isUser) {
                return (
                  <div key={i}>
                    {messageBubble}
                    <div className="flex flex-col space-y-2 mt-3">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          setInput("Create Agent");
                          await handleSendWithCustomInput("Create Agent");
                        }}
                      >
                        Create Agent
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          setInput("Go to Contacts");
                          await handleSendWithCustomInput("Go to Contacts");
                          setNextClickCount(4); // Disable Next button
                        }}
                      >
                        Import Contacts
                      </Button>
                    </div>
                  </div>
                );
              }

              // For all other messages, render as usual
              return messageBubble;
            })}

            {isLoading && (
              <div className="flex items-center space-x-2 mr-auto max-w-[90%]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="text-sm text-muted-foreground">Thinking...</span>
              </div>
            )}
          </CardContent>

          <div className="flex items-center gap-2 p-3 sm:p-4 border-t">
            <Input
              placeholder="Type a message..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              className="flex-1 text-sm"
              disabled={isLoading}
            />
            <Button
              onClick={handleSend}
              disabled={isLoading || !input.trim()}
              className="h-10 px-4 text-sm"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send"}
            </Button>
            <Button
              onClick={() => {
                let message = "";
                if (nextClickCount === 0) {
                  message = "Alright, this step’s done. What’s next?";
                } else if (nextClickCount === 1) {
                  message = "Website, Email, and WhatsApp are all set up. What should I do next?";
                } else if (nextClickCount === 2) {
                  message = "I’ve finished configuring the AI Agent. What’s the next step?";
                } else {
                  message = "Tested playground";
                }
                handleSendWithCustomInput(message);
                setNextClickCount(count => count < 3 ? count + 1 : 4);
              }}
              disabled={isLoading || nextClickCount >= 4}
              className="h-10 px-4 text-sm"
              variant="outline"
            >
              Next
            </Button>
          </div>
        </Card>
      ) : (
        <Button
          className="fixed bottom-4 right-4 sm:bottom-8 sm:right-8 rounded-full p-4 sm:p-5 shadow-2xl z-40 w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center"
          onClick={() => setOpen(true)}
        >
          <MessageSquare size={36} className="sm:size-[48px]" />
        </Button>
      )}
    </>
  );
}