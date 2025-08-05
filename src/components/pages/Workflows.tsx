import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Play, Pause, Edit, Trash2, Zap, GitBranch, Settings, BarChart3 } from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { apiClient } from "@/integrations/api/client";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { WorkflowBuilder } from "@/components/workflows/WorkflowBuilder";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
interface Workflow {
  id: string;
  name: string;
  description: string;
  is_active: boolean;
  created_at: string;
  workflow_steps: {
    step_type: string;
    step_order: number;
    configuration: any;
  }[];
}
interface WorkflowExecution {
  id: string;
  status: string;
  result: any;
  completed_at: string;
  workflow: {
    name: string;
  };
}
const workflowTemplates = [{
  id: 'escalation_workflow',
  name: 'Smart Escalation',
  description: 'Automatically escalate to human agents when customers request human support using keywords like "speak to human", "agent", "representative"',
  icon: '🆘',
  steps: [{
    type: 'trigger',
    stepType: 'message_received',
    title: 'Message Received'
  }, {
    type: 'condition',
    stepType: 'intent_detection',
    title: 'Detect Escalation Keywords',
    keywords: ['human_agent', 'speak_to_human', 'escalate', 'agent', 'representative']
  }, {
    type: 'action',
    stepType: 'escalate_to_human',
    title: 'Escalate to Human Agent'
  }]
}];
const comingSoonTemplates = [{
  id: 'collect_identity',
  name: 'Collect Contact Information',
  description: 'When identity is unknown, ask for name and email and update contacts',
  icon: '👤'
}, {
  id: 'intent_based_routing',
  name: 'Intent-Based Routing',
  description: 'Route conversations based on customer intent and keywords',
  icon: '🎯'
}];
export const Workflows = () => {
  const {
    workspace
  } = useWorkspace();
  const {
    toast
  } = useToast();
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [executions, setExecutions] = useState<WorkflowExecution[]>([]);
  const [loading, setLoading] = useState(true);
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [editingWorkflow, setEditingWorkflow] = useState<Workflow | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<any>(null);
  useEffect(() => {
    fetchWorkflows();
    fetchExecutions();
  }, [workspace?.id]);
  const fetchWorkflows = async () => {
    if (!workspace?.id) return;
    try {
      const response = await apiClient.getWorkflows(workspace.id);
      setWorkflows(response.workflows || []);
    } catch (error) {
      console.error('Error fetching workflows:', error);
      toast({
        title: "Error",
        description: "Failed to load workflows",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };
    const fetchExecutions = async () => {
    if (!workspace?.id) return;
    try {
      // For now, we'll simulate fetching executions
      // In a real implementation, this would call the backend API
      await new Promise(resolve => setTimeout(resolve, 500)); // Simulate API call
      setExecutions([]); // Empty for now
    } catch (error) {
      console.error('Error fetching executions:', error);
    }
  };
  const createWorkflowFromTemplate = async (template: any) => {
    if (!workspace?.id) return;
    try {
      // For now, we'll simulate creating a workflow
      // In a real implementation, this would call the backend API
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call
      toast({
        title: "Success",
        description: `${template.name} workflow created successfully`
      });
      fetchWorkflows();
    } catch (error) {
      console.error('Error creating workflow:', error);
      toast({
        title: "Error",
        description: "Failed to create workflow",
        variant: "destructive"
      });
    }
  };
  const getDefaultStepConfig = (stepType: string) => {
    switch (stepType) {
      case 'intent_detection':
        // Match the exact keywords used in our current Smart Escalation workflow
        return {
          intents: ['human_agent', 'speak_to_human', 'escalate', 'agent', 'representative']
        };
      case 'escalate_to_human':
        return {
          message: "I understand you'd like to speak with a human agent. Let me connect you with someone from our team who can help you better."
        };
      case 'collect_contact_info':
        return {
          message: "Hi! I'd be happy to help. Could you please provide your name and email address?",
          collectName: true,
          collectEmail: true,
          collectPhone: false
        };
      case 'send_message':
        return {
          message: 'Thank you for your message. How can I help you today?'
        };
      case 'tag_contact':
        return {
          tags: ['workflow_processed']
        };
      default:
        return {};
    }
  };
  const createDefaultWorkflow = async () => {
    if (!workspace?.id) return;
    try {
      // For now, we'll simulate creating a default workflow
      // In a real implementation, this would call the backend API
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call
      toast({
        title: "Success",
        description: "Default escalation workflow created"
      });
      fetchWorkflows();
    } catch (error) {
      console.error('Error creating workflow:', error);
      toast({
        title: "Error",
        description: "Failed to create workflow",
        variant: "destructive"
      });
    }
  };
  const toggleWorkflow = async (workflowId: string, currentStatus: boolean) => {
    try {
      // For now, we'll simulate updating a workflow
      // In a real implementation, this would call the backend API
      await new Promise(resolve => setTimeout(resolve, 500)); // Simulate API call
      toast({
        title: "Success",
        description: `Workflow ${!currentStatus ? 'activated' : 'deactivated'}`
      });
      fetchWorkflows();
    } catch (error) {
      console.error('Error updating workflow:', error);
      toast({
        title: "Error",
        description: "Failed to update workflow",
        variant: "destructive"
      });
    }
  };
  const deleteWorkflow = async (workflowId: string) => {
    try {
      // For now, we'll simulate deleting a workflow
      // In a real implementation, this would call the backend API
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call
      toast({
        title: "Success",
        description: "Workflow deleted successfully"
      });
      fetchWorkflows();
    } catch (error) {
      console.error('Error deleting workflow:', error);
      toast({
        title: "Error",
        description: "Failed to delete workflow",
        variant: "destructive"
      });
    }
  };
  if (loading) {
    return <div className="p-6">Loading workflows...</div>;
  }
  return <div className="space-y-6 max-w-full overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Workflows</h1>
        <div className="flex flex-col sm:flex-row sm:space-x-2">
          <Button disabled className="bg-gray-400 hover:bg-gray-400 cursor-not-allowed">
            <Plus className="w-4 h-4 mr-2" />
            Custom Workflow
          </Button>
          
        </div>
      </div>

      {/* Workflow Templates */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <GitBranch className="w-5 h-5" />
            <span>Quick Start Templates</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {workflowTemplates.map(template => <div key={template.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                <div className="flex items-center space-x-3 mb-3">
                  <span className="text-2xl">{template.icon}</span>
                  <div>
                    <h4 className="font-medium text-gray-900">{template.name}</h4>
                    <p className="text-sm text-gray-600">{template.description}</p>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-500">{template.steps.length} steps</span>
                  <Button size="sm" variant="outline" onClick={() => createWorkflowFromTemplate(template)}>
                    Use Template
                  </Button>
                </div>
              </div>)}
            
            {comingSoonTemplates.map(template => <div key={template.id} className="border rounded-lg p-4 bg-gray-50 opacity-60">
                <div className="flex items-center space-x-3 mb-3">
                  <span className="text-2xl grayscale">{template.icon}</span>
                  <div>
                    <h4 className="font-medium text-gray-500">{template.name}</h4>
                    <p className="text-sm text-gray-400">{template.description}</p>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">Coming soon</span>
                  <Button size="sm" variant="outline" disabled className="bg-gray-300 text-gray-500 cursor-not-allowed">
                    Coming Soon
                  </Button>
                </div>
              </div>)}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
        {/* Workflows List */}
        <div className="lg:col-span-2 space-y-4 order-2 lg:order-1">
          <Card>
            <CardHeader>
              <CardTitle>Active Workflows</CardTitle>
            </CardHeader>
            <CardContent>
              {workflows.length === 0 ? <div className="text-center py-8">
                  <GitBranch className="w-12 h-12 mx-auto opacity-50 mb-4" />
                  <p className="text-gray-500 mb-4">No workflows created yet</p>
                  <Button onClick={() => setIsBuilderOpen(true)} variant="outline">
                    <Plus className="w-4 h-4 mr-2" />
                    Create Your First Workflow
                  </Button>
                </div> : <div className="space-y-4">
                  {workflows.map(workflow => {
                const stepCount = workflow.workflow_steps?.length || 0;
                const triggers = workflow.workflow_steps?.filter(step => step.configuration?.type === 'condition').flatMap(step => step.configuration?.intents || []) || [];
                const isEscalationWorkflow = triggers.some(t => ['human_agent', 'speak_to_human', 'escalate', 'agent', 'representative'].includes(t));
                return <div key={workflow.id} className="border rounded-lg p-4">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-2">
                              <h3 className="font-semibold text-gray-900">{workflow.name}</h3>
                              <Badge variant={workflow.is_active ? 'default' : 'secondary'} className={workflow.is_active ? 'bg-green-100 text-green-800' : ''}>
                                {workflow.is_active ? 'active' : 'inactive'}
                              </Badge>
                              {isEscalationWorkflow && <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">
                                  🆘 Escalation
                                </Badge>}
                            </div>
                            <p className="text-sm text-gray-600 mb-3">{workflow.description}</p>
                            
                            <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500 mb-3">
                              <span>{stepCount} steps</span>
                              <span>•</span>
                              <span>Created: {new Date(workflow.created_at).toLocaleDateString()}</span>
                            </div>
                            
                            <div className="flex flex-wrap gap-1">
                              {triggers.map((trigger, index) => <Badge key={index} variant="outline" className="text-xs">
                                  {trigger.replace(/_/g, ' ')}
                                </Badge>)}
                            </div>
                          </div>
                          
                          <div className="flex flex-row sm:flex-col items-center gap-2">
                            <Button variant="ghost" size="sm" onClick={() => toggleWorkflow(workflow.id, workflow.is_active)}>
                              {workflow.is_active ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => {
                        setEditingWorkflow(workflow);
                        setIsBuilderOpen(true);
                      }}>
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => deleteWorkflow(workflow.id)}>
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </div>
                        </div>
                      </div>;
              })}
                </div>}
            </CardContent>
          </Card>
        </div>

        {/* Analytics & Recent Executions */}
        <div className="lg:col-span-1 space-y-4 order-1 lg:order-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <BarChart3 className="w-5 h-5" />
                <span>Workflow Stats</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Total Workflows</span>
                  <span className="font-medium">{workflows.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Active</span>
                  <span className="font-medium text-green-600">
                    {workflows.filter(w => w.is_active).length}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Recent Executions</span>
                  <span className="font-medium">{executions.length}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Executions</CardTitle>
            </CardHeader>
            <CardContent>
              {executions.length === 0 ? <p className="text-sm text-gray-500 text-center py-4">
                  No recent executions
                </p> : <div className="space-y-2">
                  {executions.slice(0, 5).map(execution => <div key={execution.id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                      <div>
                        <p className="text-xs font-medium">{execution.workflow?.name}</p>
                        <p className="text-xs text-gray-500">
                          {execution.completed_at ? new Date(execution.completed_at).toLocaleString() : 'Running...'}
                        </p>
                      </div>
                      <Badge variant={execution.status === 'completed' ? 'default' : execution.status === 'failed' ? 'destructive' : 'secondary'} className="text-xs">
                        {execution.status}
                      </Badge>
                    </div>)}
                </div>}
            </CardContent>
          </Card>

          {/* Available Node Types */}
          <Card>
            <CardHeader>
              <CardTitle>Available Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 text-sm">
                <div>
                  <div className="font-medium text-gray-900 mb-1">Triggers</div>
                  <div className="text-xs text-gray-600">
                    • Message Received<br />
                    • Contact Created<br />
                    • Email Received
                  </div>
                </div>
                <div>
                  <div className="font-medium text-gray-900 mb-1">Conditions</div>
                  <div className="text-xs text-gray-600">
                    • Intent Detection<br />
                    • Contact Exists<br />
                    • Channel Type<br />
                    • Business Hours
                  </div>
                </div>
                <div>
                  <div className="font-medium text-gray-900 mb-1">Actions</div>
                  <div className="text-xs text-gray-600">
                    • Send Message<br />
                    • Collect Contact Info<br />
                    • Update Contact<br />
                    • Tag Contact<br />
                    • Escalate to Human
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Workflow Builder */}
      <WorkflowBuilder isOpen={isBuilderOpen} onClose={() => {
      setIsBuilderOpen(false);
      setEditingWorkflow(null);
    }} editingWorkflow={editingWorkflow} onSave={() => {
      fetchWorkflows();
      fetchExecutions();
    }} />
    </div>;
};