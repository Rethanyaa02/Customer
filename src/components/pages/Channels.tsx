import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MessageCircle, Mail, Phone, MessageSquare, Copy, Settings } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { apiClient } from "@/integrations/api/client";
import { useState, useEffect } from "react";
import { WidgetPreview } from "@/components/chat-widget/WidgetPreview";
import { ImapSmtpConfig } from "./ImapSmtpConfig";
import { WhatsAppConfig } from "./WhatsAppConfig";
import { Switch } from "@/components/ui/switch";
const channels = [{
  id: "chat",
  name: "Website Chat",
  icon: MessageCircle,
  description: "Embed chat widget on your website",
  status: "connected",
  config: "Widget enabled and ready for embedding"
}, {
  id: "email",
  name: "Email Support",
  icon: Mail,
  description: "Handle support emails automatically",
  status: "connected",
  config: "support@yourcompany.com"
}, {
  id: "whatsapp",
  name: "WhatsApp Business",
  icon: MessageSquare,
  description: "Connect with customers on WhatsApp",
  status: "disconnected",
  config: "Not configured"
}, {
  id: "voice",
  name: "Voice Calls",
  icon: Phone,
  description: "AI-powered voice support",
  status: "disconnected",
  config: "LiveKit integration pending"
}];
export const Channels = ({ initialTab = "chat" }) => {
  const {
    toast
  } = useToast();
  const {
    workspace
  } = useWorkspace();
  const [activeTab, setActiveTab] = useState(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [widgetConfig, setWidgetConfig] = useState({
    position: 'bottom-right', // Hardcoded
    assistant_name: 'Support Assistant',
    profile_image_url: '',
    bubble_color: '#2563eb',
    window_size: 'small',
    opening_message: "Hello! I'm here to help. How can I assist you today?",
    require_user_identification: false
  });
  const [isLoading, setIsLoading] = useState(false);
  const [autoCloseSettings, setAutoCloseSettings] = useState<Record<string, any>>({});
  const [loadingAutoClose, setLoadingAutoClose] = useState(false);

  // Load existing configuration
  useEffect(() => {
    if (workspace?.id) {
      loadWidgetConfig();
      loadAutoCloseSettings();
    }
  }, [workspace?.id]);
  const loadWidgetConfig = async () => {
    try {
      const response = await apiClient.getWidgetConfig(workspace?.id || '');
      if (response.config) {
        setWidgetConfig({
          position: 'bottom-right', // Always set to bottom-right
          assistant_name: response.config.assistant_name,
          profile_image_url: response.config.profile_image_url || '',
          bubble_color: response.config.bubble_color,
          window_size: response.config.window_size,
          opening_message: response.config.opening_message,
          require_user_identification: response.config.require_user_identification || false
        });
      }
    } catch (error) {
      console.error('Error loading widget config:', error);
    }
  };

  const loadAutoCloseSettings = async () => {
    try {
      // For now, we'll use default auto-close settings
      // In a real implementation, this would call the backend API
      const defaultSettings = {
        chat: { auto_close_enabled: false, auto_close_duration: 24 },
        email: { auto_close_enabled: true, auto_close_duration: 72 },
        whatsapp: { auto_close_enabled: false, auto_close_duration: 24 },
        voice: { auto_close_enabled: false, auto_close_duration: 24 }
      };
      setAutoCloseSettings(defaultSettings);
    } catch (error) {
      console.error('Error loading auto-close settings:', error);
    }
  };
  const saveWidgetConfig = async () => {
    if (!workspace?.id) return;
    setIsLoading(true);
    try {
      await apiClient.updateWidgetConfig(workspace.id, {
        position: 'bottom-right', // Always save as bottom-right
        assistant_name: widgetConfig.assistant_name,
        profile_image_url: widgetConfig.profile_image_url || null,
        bubble_color: widgetConfig.bubble_color,
        window_size: widgetConfig.window_size,
        opening_message: widgetConfig.opening_message,
        require_user_identification: widgetConfig.require_user_identification
      });

      toast({
        title: "Configuration saved",
        description: "Your widget customization has been saved successfully"
      });
    } catch (error) {
      console.error('Error saving widget config:', error);
      toast({
        title: "Error",
        description: "Failed to save widget configuration",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const saveAutoCloseSettings = async (channelType: string, settings: any) => {
    if (!workspace?.id) return;
    setLoadingAutoClose(true);

    try {
      // For now, we'll simulate saving auto-close settings
      // In a real implementation, this would call the backend API
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call

      // Update local state
      setAutoCloseSettings(prev => ({
        ...prev,
        [channelType]: {
          ...prev[channelType],
          auto_close_enabled: settings.enabled,
          auto_close_duration: settings.duration
        }
      }));

      toast({
        title: "Auto-close settings saved",
        description: `${channelType.charAt(0).toUpperCase() + channelType.slice(1)} auto-close settings updated successfully`
      });
    } catch (error) {
      console.error('Error saving auto-close settings:', error);
      toast({
        title: "Error",
        description: "Failed to save auto-close settings",
        variant: "destructive"
      });
    } finally {
      setLoadingAutoClose(false);
    }
  };
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied to clipboard",
      description: "The code has been copied to your clipboard"
    });
  };
  const getWidgetCode = () => {
    if (!workspace?.id) return '<script>/* Please wait for workspace to load */</script>';
    const customDomain = 'https://cs.adya.ai';
    return `<script>
  window.ChatWidget = {
    workspaceId: '${workspace.id}',
    position: 'bottom-right',
    // Optional: Pass visitor details to create/match contacts
    // firstName: 'John',
    // lastName: 'Doe', 
    // email: 'john.doe@example.com'
  };
</script>
<script src="${customDomain}/embed.js"></script>`;
  };
  return <div className="space-y-6">
    <div className="flex items-center justify-between">
      <h1 className="text-3xl font-bold text-gray-900">Channels</h1>
      <div className="text-sm text-gray-500">
        Configure your support channels
      </div>
    </div>

    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
      <TabsList className="grid w-full grid-cols-3">
        {channels.filter(channel => channel.id !== 'voice').map(channel => {
          const Icon = channel.icon;
          return <TabsTrigger key={channel.id} value={channel.id} className="flex items-center space-x-2">
            <Icon className="w-4 h-4" />
            <span className="hidden sm:inline">{channel.name}</span>
          </TabsTrigger>;
        })}
      </TabsList>

      {channels.filter(channel => channel.id !== 'voice').map(channel => {
        const Icon = channel.icon;
        return <TabsContent key={channel.id} value={channel.id} className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Icon className="w-6 h-6 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold">{channel.name}</h3>
                    <p className="text-sm text-gray-600 font-normal">{channel.description}</p>
                  </div>
                </div>
                <Badge variant={channel.status === 'connected' ? 'default' : 'secondary'} className={channel.status === 'connected' ? 'bg-green-100 text-green-800' : ''}>
                  {channel.status}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {channel.id === 'chat' && channel.status === 'connected' ? <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Left Column - Configuration */}
                <div className="space-y-6">
                  <div className="space-y-4">
                    <div className="text-sm text-gray-600">
                      {channel.config}
                    </div>

                    <div className="bg-gray-50 p-3 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium">Widget Code</span>
                        <Button size="sm" variant="outline" onClick={() => copyToClipboard(getWidgetCode())}>
                          <Copy className="w-4 h-4 mr-2" />
                          Copy
                        </Button>
                      </div>
                      <code className="text-xs text-gray-600 break-all whitespace-pre-wrap">
                        {getWidgetCode()}
                      </code>
                      <div className="mt-2 text-xs text-gray-500 space-y-1">
                        <p>Paste this code before the closing &lt;/body&gt; tag on your website</p>
                        <div className="p-2 bg-blue-50 border border-blue-200 rounded">
                          <p className="font-medium text-blue-900 mb-1">Optional Contact Parameters:</p>
                          <p className="text-blue-800">You can uncomment and set firstName, lastName, and email to automatically create or match visitor contacts. If not provided, visitors will remain anonymous.</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4 pt-4 border-t border-gray-200">
                    <h4 className="text-sm font-medium text-gray-900">Widget Customization</h4>

                    <div className="grid grid-cols-2 gap-4">
                      {/* Removed position dropdown, only show label */}
                      <div>
                        <Label htmlFor="chat-position">Position</Label>
                        <div id="chat-position" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm items-center">
                          Bottom Right
                        </div>
                      </div>

                      <div>
                        <Label htmlFor="window-size">Window Size</Label>
                        <select id="window-size" value={widgetConfig.window_size} onChange={e => setWidgetConfig({
                          ...widgetConfig,
                          window_size: e.target.value
                        })} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                          <option value="small">Small (320x400)</option>
                          <option value="medium">Medium (380x480)</option>
                          <option value="large">Large (440x560)</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="assistant-name">Assistant Name</Label>
                      <Input id="assistant-name" placeholder="Support Assistant" value={widgetConfig.assistant_name} onChange={e => setWidgetConfig({
                        ...widgetConfig,
                        assistant_name: e.target.value
                      })} />
                    </div>

                    <div>
                      <Label htmlFor="bubble-color">Chat Bubble Color</Label>
                      <div className="flex gap-2">
                        <Input id="bubble-color" type="color" value={widgetConfig.bubble_color} onChange={e => setWidgetConfig({
                          ...widgetConfig,
                          bubble_color: e.target.value
                        })} className="w-16 h-10 p-1" />
                        <Input placeholder="#2563eb" value={widgetConfig.bubble_color} onChange={e => setWidgetConfig({
                          ...widgetConfig,
                          bubble_color: e.target.value
                        })} className="flex-1" />
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="profile-image">Profile Image URL</Label>
                      <Input id="profile-image" placeholder="https://example.com/avatar.png" value={widgetConfig.profile_image_url} onChange={e => setWidgetConfig({
                        ...widgetConfig,
                        profile_image_url: e.target.value
                      })} />
                    </div>

                    <div>
                      <Label htmlFor="opening-message">Opening Message</Label>
                      <textarea id="opening-message" className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="Hello! I'm here to help. How can I assist you today?" value={widgetConfig.opening_message} onChange={e => setWidgetConfig({
                        ...widgetConfig,
                        opening_message: e.target.value
                      })} />
                    </div>

                    <div className="pt-4 border-t border-gray-200">
                      <h4 className="text-sm font-medium text-gray-900 mb-3">User Identification</h4>
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <Label className="text-sm font-medium">Require User Identification</Label>
                          <p className="text-xs text-gray-500 mt-1">
                            When enabled, visitors must provide their name and email before starting a conversation.
                            If disabled, visitors can chat anonymously unless contact details are provided in the widget script.
                          </p>
                        </div>
                        <Switch
                          checked={widgetConfig.require_user_identification}
                          onCheckedChange={(checked) => setWidgetConfig({
                            ...widgetConfig,
                            require_user_identification: checked
                          })}
                        />
                      </div>
                    </div>

                    <div className="flex justify-end pt-4">
                      <Button size="sm" onClick={saveWidgetConfig} disabled={isLoading}>
                        {isLoading ? 'Saving...' : 'Save Changes'}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Right Column - Live Preview */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-medium text-gray-900">Live Preview</h4>
                    <span className="text-xs text-gray-500">Updates as you type</span>
                  </div>
                  <WidgetPreview config={widgetConfig} />
                  <p className="text-xs text-gray-500 text-center">
                    This is how your widget will appear on external websites
                  </p>
                </div>
              </div> : <div className="space-y-4">
                <div className="text-sm text-gray-600">
                  {channel.config}
                </div>

                {channel.id === 'email' && channel.status === 'connected' && (
                  <ImapSmtpConfig />
                )}

                {channel.id === 'whatsapp' && <WhatsAppConfig />}

                {channel.id === 'voice' && channel.status === 'disconnected' && <div className="space-y-3">
                  <div>
                    <Label htmlFor="caller-id">Outgoing Caller ID</Label>
                    <Input id="caller-id" placeholder="+1234567890" />
                  </div>
                  <div className="text-sm text-gray-600">
                    <p>Voice features include:</p>
                    <ul className="list-disc list-inside mt-1 space-y-1">

                      <li>Click-to-call for agents</li>
                      <li>Call transcript summaries</li>
                    </ul>
                  </div>
                </div>}

                {/* Auto-close settings for all channels */}
                <div className="mt-6 pt-4 border-t border-gray-200">
                  <h4 className="text-sm font-medium text-gray-900 mb-3">Auto-close Settings</h4>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <Label className="text-sm font-medium">Automatically mark conversations as closed</Label>
                        <p className="text-xs text-gray-500 mt-1">
                          {channel.id === 'chat' && "When there's no response from customer after AI message"}
                          {channel.id === 'email' && "When there's no reply after our email sent from this platform"}
                          {channel.id === 'whatsapp' && "When there's no response from customer after our message"}
                          {channel.id === 'voice' && "When there's no follow-up after the call ends"}
                        </p>
                      </div>
                      <Switch
                        checked={autoCloseSettings[channel.id]?.auto_close_enabled ?? true}
                        onCheckedChange={(enabled) => {
                          const currentSettings = autoCloseSettings[channel.id] || {};
                          saveAutoCloseSettings(channel.id, {
                            enabled,
                            duration: currentSettings.auto_close_duration ||
                              (channel.id === 'chat' ? 30 :
                                channel.id === 'email' ? 10080 :
                                  channel.id === 'whatsapp' ? 1440 : 60)
                          });
                        }}
                        disabled={loadingAutoClose}
                      />
                    </div>

                    {autoCloseSettings[channel.id]?.auto_close_enabled !== false && (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label htmlFor={`auto-close-${channel.id}`} className="text-sm">Duration</Label>
                          <Input
                            id={`auto-close-${channel.id}`}
                            type="number"
                            min="1"
                            value={autoCloseSettings[channel.id]?.auto_close_duration ||
                              (channel.id === 'chat' ? 30 :
                                channel.id === 'email' ? 10080 :
                                  channel.id === 'whatsapp' ? 1440 : 60)}
                            onChange={(e) => {
                              const duration = parseInt(e.target.value);
                              const currentSettings = autoCloseSettings[channel.id] || {};
                              saveAutoCloseSettings(channel.id, {
                                enabled: currentSettings.auto_close_enabled ?? true,
                                duration
                              });
                            }}
                            className="mt-1"
                            disabled={loadingAutoClose}
                          />
                        </div>
                        <div>
                          <Label className="text-sm">Unit</Label>
                          <div className="mt-1 px-3 py-2 bg-gray-50 rounded-md text-sm text-gray-600">
                            {channel.id === 'chat' ? 'Minutes' :
                              channel.id === 'email' ? 'Minutes (7 days = 10080)' :
                                channel.id === 'whatsapp' ? 'Minutes (24 hours = 1440)' : 'Minutes'}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>}
            </CardContent>
          </Card>
        </TabsContent>;
      })}
    </Tabs>
  </div>;
};