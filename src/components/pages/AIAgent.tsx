import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { Bot, Plus, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { apiClient } from "@/integrations/api/client";

interface GuidanceCard {
  id: string;
  title: string;
  content: string;
  enabled: boolean;
  stats: {
    used: number;
    resolved: number;
    routed: number;
  };
}

interface TriggerRule {
  id: string;
  title: string;
  rule: string;
  guidance: string;
  enabled: boolean;
}

interface AIAgentConfig {
  tone: 'professional' | 'friendly' | 'playful' | 'empathetic' | 'custom';
  customTone?: string;
  answerLength: 'concise' | 'standard' | 'thorough';
  guidanceCards: GuidanceCard[];
  triggers: TriggerRule[];
}

const defaultGuidanceCards: GuidanceCard[] = [
  {
    id: '1',
    title: 'Keep answers concise',
    content: 'Answers should be clear and to the point. Use short sentences, split paragraphs with line breaks, cap at 100 words unless the user explicitly asks for detail. Do *not* break code snippets, bullet lists, or tables.',
    enabled: true,
    stats: { used: 245, resolved: 198, routed: 12 }
  },
  {
    id: '2',
    title: 'Avoid internal jargon',
    content: 'Strip brand-internal acronyms unless the customer used them first. Prefer plain English alternatives.',
    enabled: false,
    stats: { used: 89, resolved: 76, routed: 3 }
  },
  {
    id: '3',
    title: 'Use empathetic openings',
    content: 'Start with one empathetic sentence ("I understand how frustrating…" or similar) when the customer expresses frustration.',
    enabled: false,
    stats: { used: 156, resolved: 134, routed: 8 }
  }
];

const defaultTriggers: TriggerRule[] = [
  {
    id: '1',
    title: 'Clarify brief messages',
    rule: 'If the opener is under three tokens and lacks a noun/verb',
    guidance: 'Respond with a single clarifying question asking for more detail.',
    enabled: false
  },
  {
    id: '2',
    title: 'Clarify geographical location',
    rule: 'When the user asks about availability',
    guidance: 'First confirm their country or region before answering.',
    enabled: false
  },
  {
    id: '3',
    title: 'Clarify account specifics',
    rule: 'If the user references "my order" without an ID',
    guidance: 'Ask for order number.',
    enabled: false
  }
];

export const AIAgent = () => {
  const { toast } = useToast();
  const { workspace } = useWorkspace();
  const [config, setConfig] = useState<AIAgentConfig>({
    tone: 'professional',
    answerLength: 'standard',
    guidanceCards: defaultGuidanceCards,
    triggers: defaultTriggers
  });

  // Load existing configuration
  useEffect(() => {
    if (workspace) {
      loadConfig();
    }
  }, [workspace]);

  const loadConfig = async () => {
    if (!workspace) return;

    try {
      const { workspace: workspaceData } = await apiClient.getWorkspace(workspace.id);

      if (workspaceData?.ai_agent_config) {
        setConfig(workspaceData.ai_agent_config as unknown as AIAgentConfig);
      }
    } catch (error) {
      console.error('Error loading AI agent config:', error);
    }
  };

  const applyConfigToAssistant = async () => {
    if (!workspace) return;

    try {
      // Call the MongoDB backend to update the AI agent
      await apiClient.updateWorkspace(workspace.id, {
        ai_agent_config: config as any
      });
    } catch (error) {
      console.error('Error applying config to assistant:', error);
    }
  };

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [expandedCard, setExpandedCard] = useState<string | null>(null);
  const [newGuidanceOpen, setNewGuidanceOpen] = useState(false);
  const [newTriggerOpen, setNewTriggerOpen] = useState(false);
  const [editingGuidance, setEditingGuidance] = useState<GuidanceCard | null>(null);

  // New guidance form state
  const [newGuidanceTitle, setNewGuidanceTitle] = useState('');
  const [newGuidanceContent, setNewGuidanceContent] = useState('');

  // New trigger form state
  const [newTriggerTitle, setNewTriggerTitle] = useState('');
  const [newTriggerRule, setNewTriggerRule] = useState('');
  const [newTriggerGuidance, setNewTriggerGuidance] = useState('');

  const handleConfigChange = (updates: Partial<AIAgentConfig>) => {
    setConfig(prev => ({ ...prev, ...updates }));
    setHasUnsavedChanges(true);
  };

  const handleSave = async () => {
    if (!workspace) return;

    try {
      // Save AI agent configuration to the database
      await apiClient.updateWorkspace(workspace.id, {
        ai_agent_config: config as any
      });

      // Apply the configuration to the OpenAI assistant
      await applyConfigToAssistant();

      toast({
        title: "Settings saved",
        description: "AI Agent configuration has been updated and applied to your assistant.",
      });
      setHasUnsavedChanges(false);
    } catch (error) {
      console.error('Error saving AI agent config:', error);
      toast({
        title: "Error",
        description: "Failed to save AI agent configuration. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleCancel = () => {
    // Reset to last saved state (in a real app, reload from database)
    setHasUnsavedChanges(false);
  };

  const toggleGuidanceCard = (cardId: string) => {
    const updatedCards = config.guidanceCards.map(card =>
      card.id === cardId ? { ...card, enabled: !card.enabled } : card
    );
    handleConfigChange({ guidanceCards: updatedCards });
  };

  const toggleTrigger = (triggerId: string) => {
    const updatedTriggers = config.triggers.map(trigger =>
      trigger.id === triggerId ? { ...trigger, enabled: !trigger.enabled } : trigger
    );
    handleConfigChange({ triggers: updatedTriggers });
  };

  const addNewGuidance = () => {
    if (!newGuidanceTitle.trim() || !newGuidanceContent.trim()) return;

    const newCard: GuidanceCard = {
      id: Date.now().toString(),
      title: newGuidanceTitle,
      content: newGuidanceContent,
      enabled: true,
      stats: { used: 0, resolved: 0, routed: 0 }
    };

    handleConfigChange({
      guidanceCards: [...config.guidanceCards, newCard]
    });

    setNewGuidanceTitle('');
    setNewGuidanceContent('');
    setNewGuidanceOpen(false);
  };

  const addNewTrigger = () => {
    if (!newTriggerTitle.trim() || !newTriggerRule.trim() || !newTriggerGuidance.trim()) return;

    const newTrigger: TriggerRule = {
      id: Date.now().toString(),
      title: newTriggerTitle,
      rule: newTriggerRule,
      guidance: newTriggerGuidance,
      enabled: true
    };

    handleConfigChange({
      triggers: [...config.triggers, newTrigger]
    });

    setNewTriggerTitle('');
    setNewTriggerRule('');
    setNewTriggerGuidance('');
    setNewTriggerOpen(false);
  };

  const deleteGuidanceCard = (cardId: string) => {
    const updatedCards = config.guidanceCards.filter(card => card.id !== cardId);
    handleConfigChange({ guidanceCards: updatedCards });
  };

  const deleteTrigger = (triggerId: string) => {
    const updatedTriggers = config.triggers.filter(trigger => trigger.id !== triggerId);
    handleConfigChange({ triggers: updatedTriggers });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-6 py-8">{/* ... keep existing code ... */}
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center space-x-3 mb-4">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Bot className="w-6 h-6 text-blue-600" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900">AI Agent</h1>
          </div>
          <p className="text-lg text-gray-600 max-w-3xl">
            Fine-tune how your AI Support Agent sounds, how long it speaks, when it asks for clarifications, and when it escalates to a human.
            Every choice here becomes part of the system prompt that guides your assistant's behavior.
          </p>
        </div>

        {/* Save/Cancel Buttons */}
        {hasUnsavedChanges && (
          <Card className="mb-6 bg-amber-50 border-amber-200">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <p className="text-amber-800">You have unsaved changes</p>
                <div className="space-x-2">
                  <Button variant="outline" onClick={handleCancel}>Cancel</Button>
                  <Button onClick={handleSave} className="bg-blue-600 hover:bg-blue-700">Save Changes</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Configuration Accordions */}
        <Accordion type="multiple" defaultValue={["tone", "communication", "context"]} className="space-y-4">

          {/* 1. Tone & Length */}
          <AccordionItem value="tone" className="bg-white rounded-lg border">
            <AccordionTrigger className="px-6 py-4 hover:no-underline">
              <div className="flex items-center space-x-3">
                <h3 className="text-lg font-semibold">Voice & Answer Length</h3>
              </div>
            </AccordionTrigger>
            <AccordionContent className="px-6 pb-6">
              <div className="space-y-6">
                {/* Tone Selection */}
                <div>
                  <Label className="text-base font-medium">Tone of voice</Label>
                  <RadioGroup
                    value={config.tone}
                    onValueChange={(value: any) => handleConfigChange({ tone: value })}
                    className="mt-3"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="professional" id="professional" />
                      <Label htmlFor="professional">Professional (default)</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="friendly" id="friendly" />
                      <Label htmlFor="friendly">Friendly</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="playful" id="playful" />
                      <Label htmlFor="playful">Playful</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="empathetic" id="empathetic" />
                      <Label htmlFor="empathetic">Empathetic</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="custom" id="custom" />
                      <Label htmlFor="custom">Custom</Label>
                    </div>
                  </RadioGroup>

                  {config.tone === 'custom' && (
                    <div className="mt-3">
                      <Input
                        placeholder="E.g. 'cheerful but respectful'"
                        value={config.customTone || ''}
                        onChange={(e) => handleConfigChange({ customTone: e.target.value })}
                      />
                    </div>
                  )}
                </div>

                <Separator />

                {/* Answer Length */}
                <div>
                  <Label className="text-base font-medium">Default answer length</Label>
                  <RadioGroup
                    value={config.answerLength}
                    onValueChange={(value: any) => handleConfigChange({ answerLength: value })}
                    className="mt-3"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="concise" id="concise" />
                      <Label htmlFor="concise">Concise – keep replies under ~50 words</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="standard" id="standard" />
                      <Label htmlFor="standard">Standard – 50-150 words (default)</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="thorough" id="thorough" />
                      <Label htmlFor="thorough">Thorough – go deep; no hard limit</Label>
                    </div>
                  </RadioGroup>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* 2. Communication Style */}
          <AccordionItem value="communication" className="bg-white rounded-lg border">
            <AccordionTrigger className="px-6 py-4 hover:no-underline">
              <div className="flex items-center space-x-3">
                <h3 className="text-lg font-semibold">Communication Style</h3>
              </div>
            </AccordionTrigger>
            <AccordionContent className="px-6 pb-6">
              <p className="text-sm text-gray-600 mb-4">
                Create reusable guidance on vocabulary, structure, or forbidden phrases.
              </p>

              <div className="space-y-4">
                <Sheet open={newGuidanceOpen} onOpenChange={setNewGuidanceOpen}>
                  <SheetTrigger asChild>
                    <Button className="bg-blue-600 hover:bg-blue-700">
                      <Plus className="w-4 h-4 mr-2" />
                      New guidance
                    </Button>
                  </SheetTrigger>
                  <SheetContent>
                    <SheetHeader>
                      <SheetTitle>Create New Guidance</SheetTitle>
                      <SheetDescription>
                        Add a new communication guideline for your AI agent.
                      </SheetDescription>
                    </SheetHeader>
                    <div className="space-y-4 mt-6">
                      <div>
                        <Label htmlFor="guidanceTitle">Title</Label>
                        <Input
                          id="guidanceTitle"
                          value={newGuidanceTitle}
                          onChange={(e) => setNewGuidanceTitle(e.target.value)}
                          placeholder="e.g. Avoid technical jargon"
                        />
                      </div>
                      <div>
                        <Label htmlFor="guidanceContent">Guidance</Label>
                        <Textarea
                          id="guidanceContent"
                          value={newGuidanceContent}
                          onChange={(e) => setNewGuidanceContent(e.target.value)}
                          placeholder="Describe the specific guidance for the AI agent..."
                          rows={6}
                        />
                      </div>
                      <div className="flex space-x-2">
                        <Button variant="outline" onClick={() => setNewGuidanceOpen(false)}>
                          Cancel
                        </Button>
                        <Button onClick={addNewGuidance}>Create Guidance</Button>
                      </div>
                    </div>
                  </SheetContent>
                </Sheet>

                {/* Guidance Cards */}
                <div className="space-y-3">
                  {config.guidanceCards.map((card) => (
                    <Card key={card.id} className="border">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-3 mb-2">
                              <h4 className="font-medium cursor-pointer" onClick={() => setExpandedCard(expandedCard === card.id ? null : card.id)}>
                                {card.title}
                              </h4>
                              <Badge variant={card.enabled ? "default" : "secondary"}>
                                {card.enabled ? "Enabled" : "Disabled"}
                              </Badge>
                              <div className="flex items-center space-x-4 text-xs text-gray-500">
                                <span>{card.stats.used} Used</span>
                                <span>{card.stats.resolved} Resolved</span>
                                <span>{card.stats.routed} Routed</span>
                              </div>
                            </div>

                            {expandedCard === card.id && (
                              <Textarea
                                value={card.content}
                                onChange={(e) => {
                                  const updatedCards = config.guidanceCards.map(c =>
                                    c.id === card.id ? { ...c, content: e.target.value } : c
                                  );
                                  handleConfigChange({ guidanceCards: updatedCards });
                                }}
                                className="mt-2"
                                rows={4}
                              />
                            )}
                          </div>

                          <div className="flex items-center space-x-2 ml-4">
                            <Switch
                              checked={card.enabled}
                              onCheckedChange={() => toggleGuidanceCard(card.id)}
                            />
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => deleteGuidanceCard(card.id)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* 3. Context & Clarification - Temporarily Hidden */}
          {/* <AccordionItem value="context" className="bg-white rounded-lg border">
            ... Context & Clarification section temporarily hidden ...
          </AccordionItem> */}
        </Accordion>
      </div>

    </div>
  );
};