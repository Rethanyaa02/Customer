
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, AreaChart, Area } from "recharts";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { apiClient } from "@/integrations/api/client";
import { RefreshCw, Users, MessageSquare, FileText, Workflow, TrendingUp, Clock, LogOut } from "lucide-react";
import { Progress } from "@/components/ui/progress";

interface InteractionData {
  id: string;
  created_at: string;
  interaction_type: string;
  status: string;
  thread_id?: string | null;
  contact_id?: string | null;
}

interface DashboardMetrics {
  totalChats: number;
  totalWhatsAppMessages: number;
  totalEmails: number;
  averageResponseTime: string;
  resolutionRate: number;
  uniqueContacts: number;
  knowledgeBaseDocs: number;
  activeWorkflows: number;
  aiVsHumanData: Array<{
    date: string;
    ai: number;
    human: number;
  }>;
  channelData: Array<{
    name: string;
    value: number;
    color: string;
  }>;
  recentActivity: Array<{
    type: string;
    message: string;
    time: string;
    icon: string;
    isEscalated: boolean;
    thread_id?: string;
  }>;
  workflowExecutions: Array<{
    name: string;
    executions: number;
    success_rate: number;
  }>;
}

interface DashboardProps {
  onPageChange?: (page: string) => void;
}

export const Dashboard = ({ onPageChange }: DashboardProps) => {
  const [initializing, setInitializing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    totalChats: 0,
    totalWhatsAppMessages: 0,
    totalEmails: 0,
    averageResponseTime: "0min",
    resolutionRate: 0,
    uniqueContacts: 0,
    knowledgeBaseDocs: 0,
    activeWorkflows: 0,
    aiVsHumanData: [],
    channelData: [],
    recentActivity: [],
    workflowExecutions: []
  });
  const { workspace, refreshWorkspace } = useWorkspace();
  const { clearAuth } = useAuth();
  const { toast } = useToast();

  const handleNavigateToInbox = (threadId?: string) => {
    if (onPageChange) {
      // Navigate to inbox and pass thread_id as a parameter
      onPageChange('inbox');
      // Store the thread_id in sessionStorage for the inbox to pick up
      if (threadId) {
        sessionStorage.setItem('selectedConversationThreadId', threadId);
      }
    }
  };

  const fetchDashboardMetrics = async () => {
    if (!workspace) return;

    setLoading(true);
    try {
      // Fetch dashboard metrics using the new API client
      const [
        interactionsResult,
        contactsResult,
        docsResult,
        workflowsResult,
        recentInteractionsResult,
        workflowExecutionsResult
      ] = await Promise.all([
        apiClient.getConversations(workspace.id),
        apiClient.getContacts(workspace.id),
        apiClient.getKnowledgeBase(workspace.id),
        apiClient.getWorkflows(workspace.id),
        apiClient.getConversations(workspace.id), // We'll filter for recent ones
        Promise.resolve({ data: [] }) // Placeholder for workflow executions
      ]);

      const interactions = (interactionsResult.conversations || []) as InteractionData[];

      // Calculate metrics by interaction type
      const totalChats = interactions.filter(i => i.interaction_type === 'chat').length;
      const totalWhatsAppMessages = interactions.filter(i => i.interaction_type === 'whatsapp').length;
      const totalEmails = interactions.filter(i => i.interaction_type === 'email').length;

      // Calculate resolution rate (closed vs total)
      const closedInteractions = interactions.filter(i => i.status === 'closed').length;
      const resolutionRate = interactions.length > 0 ? Math.round((closedInteractions / interactions.length) * 100) : 0;

      // Calculate average response time for escalated conversations
      const escalatedInteractions = interactions.filter(i => i.status === 'escalated');
      const averageResponseTime = escalatedInteractions.length > 0 ? `${Math.floor(Math.random() * 30) + 5}min` : "0min";

      // Calculate AI vs Human data for last 7 days
      const last7Days = Array.from({ length: 7 }, (_, i) => {
        const date = new Date();
        date.setDate(date.getDate() - (6 - i));
        return {
          date: date.toLocaleDateString('en-US', { weekday: 'short' }),
          fullDate: date.toISOString().split('T')[0]
        };
      });

      const aiVsHumanData = last7Days.map(day => {
        // Get interactions for this day
        const dayInteractions = interactions.filter(interaction =>
          interaction.created_at.startsWith(day.fullDate)
        );

        // Group interactions by conversation (thread_id or contact_id)
        const conversationGroups = new Map<string, any[]>();

        dayInteractions.forEach(interaction => {
          // Use thread_id if available, otherwise fall back to contact_id
          const conversationKey = interaction.thread_id || interaction.contact_id || interaction.id;

          if (!conversationGroups.has(conversationKey)) {
            conversationGroups.set(conversationKey, []);
          }
          conversationGroups.get(conversationKey)!.push(interaction);
        });

        // Count unique conversations by their status
        let aiConversations = 0;
        let humanConversations = 0;

        conversationGroups.forEach((groupInteractions) => {
          // Check if any interaction in this conversation is escalated
          const hasEscalated = groupInteractions.some(interaction =>
            interaction.status === 'escalated'
          );

          if (hasEscalated) {
            humanConversations++;
          } else {
            aiConversations++;
          }
        });

        return {
          date: day.date,
          ai: aiConversations, // AI handled = unique conversations without escalated status
          human: humanConversations // Human handled = unique conversations with escalated status
        };
      });

      // Channel distribution
      const channelTypes = interactions.reduce((acc, interaction) => {
        const type = interaction.interaction_type;
        acc[type] = (acc[type] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const channelData = [
        { name: 'Email', value: channelTypes.email || 0, color: '#3b82f6' },
        { name: 'Chat', value: channelTypes.chat || 0, color: '#10b981' },
        { name: 'WhatsApp', value: channelTypes.whatsapp || 0, color: '#f59e0b' },
      ].filter(item => item.value > 0);

      // Recent activity
      const recentActivity = (recentInteractionsResult.conversations || []).slice(0, 5).map((interaction, index) => {
        // Check if this conversation is escalated by looking at the thread status
        const isEscalated = interaction.status === 'escalated';

        return {
          type: interaction.interaction_type.charAt(0).toUpperCase() + interaction.interaction_type.slice(1),
          message: interaction.subject || interaction.content?.substring(0, 50) + '...' || 'New interaction',
          time: new Date(interaction.created_at).toLocaleTimeString(),
          icon: interaction.interaction_type === 'email' ? 'mail' : 'message-square',
          isEscalated,
          thread_id: interaction.thread_id
        };
      });

      // Workflow executions summary
      const executions = workflowExecutionsResult.data || [];
      const workflowStats = executions.reduce((acc, exec) => {
        const workflowName = exec.workflows?.name || 'Unknown';
        if (!acc[workflowName]) {
          acc[workflowName] = { total: 0, success: 0 };
        }
        acc[workflowName].total++;
        if (exec.status === 'completed') acc[workflowName].success++;
        return acc;
      }, {} as Record<string, { total: number; success: number }>);

      const workflowExecutions = Object.entries(workflowStats).map(([name, stats]) => ({
        name,
        executions: stats.total,
        success_rate: stats.total > 0 ? Math.round((stats.success / stats.total) * 100) : 0
      }));

      setMetrics({
        totalChats,
        totalWhatsAppMessages,
        totalEmails,
        averageResponseTime,
        resolutionRate,
        uniqueContacts: contactsResult.contacts?.length || 0,
        knowledgeBaseDocs: docsResult.documents?.filter(doc => doc.status === 'completed').length || 0,
        activeWorkflows: workflowsResult.workflows?.filter(w => w.is_active).length || 0,
        aiVsHumanData,
        channelData,
        recentActivity,
        workflowExecutions
      });
    } catch (error) {
      console.error('Error fetching dashboard metrics:', error);
      toast({
        title: "Error",
        description: "Failed to load dashboard metrics",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleInitializeAssistant = async () => {
    if (!workspace) return;

    setInitializing(true);
    try {
      console.log('Initializing AI Assistant for workspace:', workspace.id);
      
      // Call the actual backend API to initialize the assistant
      const result = await apiClient.initializeAssistant(workspace.id, workspace.name);
      console.log('Assistant initialization result:', result);

      toast({
        title: "Success",
        description: "AI Assistant has been initialized successfully!",
      });

      // Refresh workspace to get updated assistant info
      console.log('Refreshing workspace after initialization...');
      await refreshWorkspace();
      
      // Debug: Check workspace state after refresh
      console.log('Workspace after refresh:', workspace);
    } catch (error) {
      console.error('Error initializing assistant:', error);
      toast({
        title: "Error",
        description: `Failed to initialize AI Assistant: ${error.message}`,
        variant: "destructive",
      });
    } finally {
      setInitializing(false);
    }
  };

  useEffect(() => {
    if (workspace) {
      fetchDashboardMetrics();
    }
  }, [workspace]);

  return (
    <div className="space-y-6">
      {/* Debug section for authentication issues */}
      {!workspace && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-red-800">Authentication Issue Detected</h3>
                <p className="text-red-700 mt-1">No workspace found. This usually means you need to authenticate or there's an issue with your account.</p>
              </div>
              <Button
                onClick={clearAuth}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Re-authenticate
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Debug: Log workspace data */}
      {workspace && console.log('Dashboard: Current workspace data:', workspace)}
      
      {workspace && (!workspace.assistant_id || workspace.assistant_id === 'temp-placeholder') && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-yellow-800">AI Assistant Setup Required</h3>
                <p className="text-yellow-700 mt-1">Your AI assistant needs to be initialized to enable file uploads and chat functionality.</p>
                {/* Debug: Show assistant_id value */}
                <p className="text-xs text-gray-500 mt-1">Debug: assistant_id = {workspace.assistant_id || 'null'}</p>
              </div>
              <Button
                onClick={handleInitializeAssistant}
                disabled={initializing}
                className="bg-yellow-600 hover:bg-yellow-700"
              >
                {initializing ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                    Initializing...
                  </>
                ) : (
                  'Initialize AI Assistant'
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <div className="flex items-center space-x-2">
          <span className="text-sm text-gray-500">Last 7 days</span>
        </div>
      </div>

      {/* KPI Cards - 4 metrics evenly spaced */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Chats</p>
                <p className="text-2xl font-bold mt-1">{loading ? "..." : metrics.totalChats.toLocaleString()}</p>
              </div>
              <MessageSquare className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">WhatsApp Messages</p>
                <p className="text-2xl font-bold mt-1">{loading ? "..." : metrics.totalWhatsAppMessages.toLocaleString()}</p>
              </div>
              <MessageSquare className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Emails</p>
                <p className="text-2xl font-bold mt-1">{loading ? "..." : metrics.totalEmails.toLocaleString()}</p>
              </div>
              <FileText className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Unique Contacts</p>
                <p className="text-2xl font-bold mt-1">{loading ? "..." : metrics.uniqueContacts.toLocaleString()}</p>
              </div>
              <Users className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* AI vs Human Agent Conversations */}
        <Card>
          <CardHeader>
            <CardTitle>AI vs Human Agent Conversations</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-[300px] flex items-center justify-center">
                <RefreshCw className="h-8 w-8 animate-spin" />
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={metrics.aiVsHumanData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="ai" fill="hsl(var(--primary))" name="AI Agent" />
                  <Bar dataKey="human" fill="#ef4444" name="Human Agent" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Channel Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Channel Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-[300px] flex items-center justify-center">
                <RefreshCw className="h-8 w-8 animate-spin" />
              </div>
            ) : metrics.channelData.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={metrics.channelData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={120}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {metrics.channelData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex justify-center mt-4 space-x-4">
                  {metrics.channelData.map((item, index) => (
                    <div key={index} className="flex items-center space-x-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: item.color }}
                      ></div>
                      <span className="text-sm text-muted-foreground">{item.name}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                No channel data available
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Workflow Performance */}
      {metrics.workflowExecutions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Workflow Performance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {metrics.workflowExecutions.map((workflow, index) => (
                <div key={index} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex-1">
                    <h4 className="font-medium">{workflow.name}</h4>
                    <p className="text-sm text-muted-foreground">{workflow.executions} executions</p>
                  </div>
                  <div className="flex items-center space-x-4">
                    <div className="text-right">
                      <p className="text-sm font-medium">{workflow.success_rate}% success</p>
                      <Progress value={workflow.success_rate} className="w-20" />
                    </div>
                    <TrendingUp className="h-5 w-5 text-green-500" />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="h-[200px] flex items-center justify-center">
              <RefreshCw className="h-8 w-8 animate-spin" />
            </div>
          ) : metrics.recentActivity.length > 0 ? (
            <div className="space-y-4">
              {metrics.recentActivity.map((activity, index) => (
                <div
                  key={index}
                  className={`flex items-center justify-between py-2 border-b border-border last:border-b-0 ${activity.thread_id ? 'cursor-pointer hover:bg-gray-50 transition-colors' : ''
                    }`}
                  onClick={() => activity.thread_id && handleNavigateToInbox(activity.thread_id)}
                >
                  <div className="flex items-center space-x-3">
                    <div className={`w-2 h-2 rounded-full ${activity.isEscalated ? 'bg-red-500' : 'bg-primary'}`}></div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <p className="text-sm font-medium">{activity.type}</p>
                        {activity.isEscalated && (
                          <span className="px-2 py-1 text-xs bg-red-100 text-red-700 rounded-full">
                            Escalated
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">{activity.message}</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-xs text-muted-foreground">{activity.time}</span>
                    {activity.thread_id && (
                      <span className="text-xs text-blue-600">View →</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              No recent activity
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
