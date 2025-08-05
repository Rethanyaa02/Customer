import { useState, useCallback, useEffect } from 'react';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Trash2, Plus, Settings, Play, Save, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspace } from '@/contexts/WorkspaceContext';

export interface WorkflowStep {
  id: string;
  type: 'trigger' | 'condition' | 'action';
  stepType: string;
  title: string;
  configuration: any;
  position: number;
}

export interface WorkflowBuilderProps {
  isOpen: boolean;
  onClose: () => void;
  editingWorkflow?: any;
  onSave: () => void;
}

const STEP_TYPES = {
  trigger: [
    { id: 'message_received', label: 'Message Received', description: 'Triggers when a new message is received' },
    { id: 'contact_created', label: 'Contact Created', description: 'Triggers when a new contact is created' },
    { id: 'email_received', label: 'Email Received', description: 'Triggers when an email is received' }
  ],
  condition: [
    { id: 'intent_detection', label: 'Intent Detection', description: 'Check if message contains specific keywords' },
    { id: 'contact_exists', label: 'Contact Exists', description: 'Check if contact already exists' },
    { id: 'channel_type', label: 'Channel Type', description: 'Check the communication channel' },
    { id: 'business_hours', label: 'Business Hours', description: 'Check if current time is within business hours' }
  ],
  action: [
    { id: 'send_message', label: 'Send Message', description: 'Send an automated response' },
    { id: 'collect_contact_info', label: 'Collect Contact Info', description: 'Ask for name and email' },
    { id: 'update_contact', label: 'Update Contact', description: 'Update contact information' },
    { id: 'escalate_to_human', label: 'Escalate to Human', description: 'Transfer to human agent' },
    { id: 'create_ticket', label: 'Create Support Ticket', description: 'Create a support ticket' },
    { id: 'tag_contact', label: 'Tag Contact', description: 'Add tags to contact' }
  ]
};

export const WorkflowBuilder = ({ isOpen, onClose, editingWorkflow, onSave }: WorkflowBuilderProps) => {
  const { workspace } = useWorkspace();
  const { toast } = useToast();
  const [workflowName, setWorkflowName] = useState('');
  const [workflowDescription, setWorkflowDescription] = useState('');
  const [steps, setSteps] = useState<WorkflowStep[]>([]);
  const [selectedStep, setSelectedStep] = useState<WorkflowStep | null>(null);
  const [isConfiguring, setIsConfiguring] = useState(false);

  // Load editing workflow data when it changes
  useEffect(() => {
    if (editingWorkflow) {
      setWorkflowName(editingWorkflow.name || '');
      setWorkflowDescription(editingWorkflow.description || '');
      
      // Convert database workflow steps to builder format
      if (editingWorkflow.workflow_steps) {
        const convertedSteps: WorkflowStep[] = editingWorkflow.workflow_steps
          .sort((a: any, b: any) => a.step_order - b.step_order)
          .map((dbStep: any, index: number) => ({
            id: `step-${dbStep.id}`,
            type: dbStep.configuration?.type || 'action',
            stepType: dbStep.step_type,
            title: dbStep.configuration?.title || dbStep.step_type.replace('_', ' '),
            configuration: dbStep.configuration || {},
            position: index
          }));
        setSteps(convertedSteps);
      }
    } else {
      // Reset form when not editing
      setWorkflowName('');
      setWorkflowDescription('');
      setSteps([]);
    }
  }, [editingWorkflow]);

  const addStep = (type: 'trigger' | 'condition' | 'action', stepType: string) => {
    const stepInfo = STEP_TYPES[type].find(s => s.id === stepType);
    if (!stepInfo) return;

    const newStep: WorkflowStep = {
      id: `step-${Date.now()}`,
      type,
      stepType,
      title: stepInfo.label,
      configuration: {},
      position: steps.length
    };

    setSteps([...steps, newStep]);
  };

  const removeStep = (stepId: string) => {
    setSteps(steps.filter(step => step.id !== stepId));
  };

  const onDragEnd = useCallback((result: any) => {
    if (!result.destination) return;

    const sourceIndex = result.source.index;
    const destinationIndex = result.destination.index;

    if (sourceIndex === destinationIndex) return;

    const items = Array.from(steps);
    const [reorderedItem] = items.splice(sourceIndex, 1);
    items.splice(destinationIndex, 0, reorderedItem);

    // Update positions
    const updatedItems = items.map((item, index) => ({
      ...item,
      position: index
    }));

    setSteps(updatedItems);
  }, [steps]);

  const configureStep = (step: WorkflowStep) => {
    setSelectedStep(step);
    setIsConfiguring(true);
  };

  const updateStepConfiguration = (stepId: string, configuration: any) => {
    setSteps(steps.map(step => 
      step.id === stepId ? { ...step, configuration } : step
    ));
    setIsConfiguring(false);
    setSelectedStep(null);
  };

  const saveWorkflow = async () => {
    if (!workflowName.trim() || !workspace?.id) {
      toast({
        title: "Error",
        description: "Please provide a workflow name",
        variant: "destructive",
      });
      return;
    }

    if (steps.length === 0) {
      toast({
        title: "Error", 
        description: "Please add at least one step to the workflow",
        variant: "destructive",
      });
      return;
    }

    try {
      let workflowId = editingWorkflow?.id;

      if (editingWorkflow?.id) {
        // Update existing workflow
        const { error: workflowError } = await supabase
          .from('workflows')
          .update({
            name: workflowName,
            description: workflowDescription,
          })
          .eq('id', editingWorkflow.id);

        if (workflowError) throw workflowError;

        // Delete existing steps
        const { error: deleteError } = await supabase
          .from('workflow_steps')
          .delete()
          .eq('workflow_id', editingWorkflow.id);

        if (deleteError) throw deleteError;

        workflowId = editingWorkflow.id;
      } else {
        // Create new workflow
        const { data: workflow, error: workflowError } = await supabase
          .from('workflows')
          .insert({
            workspace_id: workspace.id,
            name: workflowName,
            description: workflowDescription,
            is_active: true
          })
          .select()
          .single();

        if (workflowError) throw workflowError;
        workflowId = workflow.id;
      }

      // Create workflow steps
      const workflowSteps = steps.map(step => ({
        workflow_id: workflowId,
        step_type: step.stepType,
        step_order: step.position,
        configuration: {
          type: step.type,
          title: step.title,
          ...step.configuration
        }
      }));

      const { error: stepsError } = await supabase
        .from('workflow_steps')
        .insert(workflowSteps);

      if (stepsError) throw stepsError;

      toast({
        title: "Success",
        description: editingWorkflow ? "Workflow updated successfully" : "Workflow saved successfully",
      });

      onSave();
      onClose();
      
      // Reset form
      setWorkflowName('');
      setWorkflowDescription('');
      setSteps([]);
    } catch (error) {
      console.error('Error saving workflow:', error);
      toast({
        title: "Error",
        description: "Failed to save workflow",
        variant: "destructive",
      });
    }
  };

  const getStepColor = (type: string) => {
    switch (type) {
      case 'trigger': return 'bg-green-100 text-green-800 border-green-200';
      case 'condition': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'action': return 'bg-purple-100 text-purple-800 border-purple-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Workflow Builder</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-12 gap-6">
          {/* Workflow Configuration */}
          <div className="col-span-4 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Workflow Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    value={workflowName}
                    onChange={(e) => setWorkflowName(e.target.value)}
                    placeholder="Enter workflow name"
                  />
                </div>
                <div>
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={workflowDescription}
                    onChange={(e) => setWorkflowDescription(e.target.value)}
                    placeholder="Describe what this workflow does"
                    rows={3}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Step Types */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Add Steps</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-xs text-gray-500 mb-4 p-2 bg-gray-50 rounded">
                  Step creation is disabled. You can only modify existing workflows.
                </div>
                {Object.entries(STEP_TYPES).map(([type, stepTypes]) => (
                  <div key={type}>
                    <Label className="text-xs font-medium uppercase tracking-wide text-gray-400">
                      {type}s
                    </Label>
                    <div className="space-y-2 mt-2">
                      {stepTypes.map((stepType) => (
                        <Button
                          key={stepType.id}
                          variant="outline"
                          size="sm"
                          className="w-full justify-start h-auto p-3 bg-gray-50 text-gray-400 cursor-not-allowed"
                          disabled
                        >
                          <div className="text-left">
                            <div className="font-medium text-xs">{stepType.label}</div>
                            <div className="text-xs text-gray-400 mt-1">{stepType.description}</div>
                          </div>
                        </Button>
                      ))}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Workflow Canvas */}
          <div className="col-span-8">
            <Card className="h-full">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-sm">Workflow Steps</CardTitle>
                <div className="flex space-x-2">
                  <Button onClick={saveWorkflow} size="sm">
                    <Save className="w-4 h-4 mr-2" />
                    Save Workflow
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {steps.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    <div className="mb-4">
                      <Play className="w-12 h-12 mx-auto opacity-50" />
                    </div>
                    <p>Add steps from the left panel to build your workflow</p>
                  </div>
                ) : (
                  <DragDropContext onDragEnd={onDragEnd}>
                    <Droppable droppableId="workflow-steps" type="step">
                      {(provided, snapshot) => (
                        <div
                          {...provided.droppableProps}
                          ref={provided.innerRef}
                          className={`space-y-4 min-h-[200px] p-4 rounded-lg transition-colors ${
                            snapshot.isDraggingOver ? 'bg-blue-50 border-2 border-dashed border-blue-300' : 'bg-gray-50 border-2 border-dashed border-gray-200'
                          }`}
                        >
                          {steps.map((step, index) => (
                            <Draggable 
                              key={`${step.id}-${index}`} 
                              draggableId={`${step.id}-${index}`} 
                              index={index}
                            >
                              {(provided, snapshot) => (
                                <div
                                  ref={provided.innerRef}
                                  {...provided.draggableProps}
                                  {...provided.dragHandleProps}
                                  className={`border rounded-lg p-4 bg-white shadow-sm transition-all ${
                                    getStepColor(step.type)
                                  } ${
                                    snapshot.isDragging ? 'shadow-lg scale-105 rotate-1' : 'hover:shadow-md'
                                  }`}
                                  style={{
                                    ...provided.draggableProps.style,
                                  }}
                                >
                                  <div className="flex items-center justify-between">
                                    <div className="flex-1">
                                      <div className="flex items-center space-x-2 mb-2">
                                        <Badge variant="outline" className="text-xs">
                                          {step.type}
                                        </Badge>
                                        <h4 className="font-medium">{step.title}</h4>
                                        <div className="text-xs text-gray-400 ml-auto">
                                          Step {index + 1}
                                        </div>
                                      </div>
                                      <p className="text-sm text-gray-600">
                                        {step.stepType.replace(/_/g, ' ')}
                                      </p>
                                      {step.configuration?.intents && (
                                        <div className="mt-2 flex flex-wrap gap-1">
                                          {step.configuration.intents.slice(0, 3).map((intent: string, i: number) => (
                                            <Badge key={i} variant="secondary" className="text-xs">
                                              {intent.replace(/_/g, ' ')}
                                            </Badge>
                                          ))}
                                          {step.configuration.intents.length > 3 && (
                                            <Badge variant="secondary" className="text-xs">
                                              +{step.configuration.intents.length - 3} more
                                            </Badge>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                    <div className="flex space-x-2 ml-4">
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          configureStep(step);
                                        }}
                                        className="p-1"
                                      >
                                        <Settings className="w-4 h-4" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          removeStep(step.id);
                                        }}
                                        className="p-1 text-red-500 hover:text-red-700"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </Draggable>
                          ))}
                          {provided.placeholder}
                        </div>
                      )}
                    </Droppable>
                  </DragDropContext>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Step Configuration Modal */}
        <StepConfigurationModal
          step={selectedStep}
          isOpen={isConfiguring}
          onClose={() => setIsConfiguring(false)}
          onSave={updateStepConfiguration}
        />
      </DialogContent>
    </Dialog>
  );
};

// Step Configuration Modal Component
interface StepConfigurationModalProps {
  step: WorkflowStep | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (stepId: string, configuration: any) => void;
}

const StepConfigurationModal = ({ step, isOpen, onClose, onSave }: StepConfigurationModalProps) => {
  const [config, setConfig] = useState<any>({});

  // Load existing configuration when step changes
  useEffect(() => {
    if (step) {
      setConfig(step.configuration || {});
    }
  }, [step]);

  const handleSave = () => {
    if (!step) return;
    onSave(step.id, config);
    onClose();
  };

  if (!step) return null;

  const renderConfiguration = () => {
    switch (step.stepType) {
      case 'intent_detection':
        return (
          <div className="space-y-4">
            <div>
              <Label>Keywords/Intents</Label>
              <Textarea
                value={config.intents?.join(', ') || ''}
                onChange={(e) => setConfig({ ...config, intents: e.target.value.split(',').map(s => s.trim()) })}
                placeholder="Enter keywords separated by commas (e.g., help, support, issue)"
              />
            </div>
          </div>
        );
      
      case 'collect_contact_info':
        return (
          <div className="space-y-4">
            <div>
              <Label>Message to Send</Label>
              <Textarea
                value={config.message || ''}
                onChange={(e) => setConfig({ ...config, message: e.target.value })}
                placeholder="Hi! I'd be happy to help. Could you please provide your name and email address?"
                rows={3}
              />
            </div>
            <div>
              <Label>Fields to Collect</Label>
              <div className="space-y-2">
                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={config.collectName || false}
                    onChange={(e) => setConfig({ ...config, collectName: e.target.checked })}
                  />
                  <span>Name</span>
                </label>
                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={config.collectEmail || false}
                    onChange={(e) => setConfig({ ...config, collectEmail: e.target.checked })}
                  />
                  <span>Email</span>
                </label>
                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={config.collectPhone || false}
                    onChange={(e) => setConfig({ ...config, collectPhone: e.target.checked })}
                  />
                  <span>Phone</span>
                </label>
              </div>
            </div>
          </div>
        );

      case 'send_message':
        return (
          <div className="space-y-4">
            <div>
              <Label>Message</Label>
              <Textarea
                value={config.message || ''}
                onChange={(e) => setConfig({ ...config, message: e.target.value })}
                placeholder="Enter the message to send"
                rows={4}
              />
            </div>
          </div>
        );

      case 'tag_contact':
        return (
          <div className="space-y-4">
            <div>
              <Label>Tags</Label>
              <Input
                value={config.tags?.join(', ') || ''}
                onChange={(e) => setConfig({ ...config, tags: e.target.value.split(',').map(s => s.trim()) })}
                placeholder="Enter tags separated by commas"
              />
            </div>
          </div>
        );

      case 'channel_type':
        return (
          <div className="space-y-4">
            <div>
              <Label>Channel</Label>
              <Select value={config.channel || ''} onValueChange={(value) => setConfig({ ...config, channel: value })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select channel" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="chat">Chat</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  <SelectItem value="phone">Phone</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        );

      default:
        return (
          <div className="text-center py-4 text-gray-500">
            <p>No configuration options for this step type.</p>
          </div>
        );
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Configure: {step.title}</DialogTitle>
        </DialogHeader>
        
        <div className="py-4">
          {renderConfiguration()}
        </div>

        <div className="flex justify-end space-x-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave}>
            Save Configuration
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};