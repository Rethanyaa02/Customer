import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle, AlertCircle, Mail, Clock, Settings } from 'lucide-react';
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import { apiClient } from "@/integrations/api/client";

interface ImapSmtpConfig {
  id: string;
  sender_name: string;
  sender_email: string;
  username: string;
  password: string;
  smtp_host: string;
  smtp_port: number;
  imap_host: string;
  imap_port: number;
  auto_reply_enabled: boolean;
  auto_reply_delay_minutes: number;
  auto_close_enabled: boolean;
  auto_close_duration: number;
}

export const ImapSmtpConfig = () => {
  const [config, setConfig] = useState<Partial<ImapSmtpConfig>>({
    sender_name: '',
    sender_email: '',
    username: '',
    password: '',
    smtp_host: '',
    smtp_port: 587,
    imap_host: '',
    imap_port: 993,
    auto_reply_enabled: false,
    auto_reply_delay_minutes: 60,
    auto_close_enabled: false,
    auto_close_duration: 1440
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const { workspace } = useWorkspace();
  const { toast } = useToast();

  // Load existing configuration
  useEffect(() => {
    if (workspace?.id) {
      loadConfig();
    }
  }, [workspace?.id]);

  const loadConfig = async () => {
    try {
      const result = await apiClient.getEmailConfig(workspace?.id);
      if (result.config) {
        setConfig(result.config);
        setIsSaved(true);
      }
    } catch (error) {
      console.error('Error loading IMAP/SMTP config:', error);
    }
  };

  const saveConfig = async () => {
    if (!workspace?.id || !config.sender_email?.trim() || !config.smtp_host?.trim() || !config.imap_host?.trim()) {
      toast({
        title: "Missing required fields",
        description: "Please fill in all required fields",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);
    try {
      const result = await apiClient.updateEmailConfig(workspace.id, {
        sender_name: config.sender_name?.trim() || '',
        sender_email: config.sender_email.trim(),
        username: config.username?.trim() || '',
        password: config.password?.trim() || '',
        smtp_host: config.smtp_host.trim(),
        smtp_port: config.smtp_port || 587,
        imap_host: config.imap_host.trim(),
        imap_port: config.imap_port || 993,
        auto_reply_enabled: config.auto_reply_enabled || false,
        auto_reply_delay_minutes: config.auto_reply_delay_minutes || 60,
        auto_close_enabled: config.auto_close_enabled || false,
        auto_close_duration: config.auto_close_duration || 1440
      });

      setIsSaved(true);
      toast({
        title: "Email configuration saved",
        description: "Your IMAP/SMTP settings have been configured successfully"
      });
    } catch (error: any) {
      console.error('Error saving config:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to save email configuration",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const updateConfig = (field: keyof ImapSmtpConfig, value: any) => {
    setConfig(prev => ({ ...prev, [field]: value }));
    setIsSaved(false);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Settings className="w-5 h-5" />
            <span>Email Configuration</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Configure your IMAP and SMTP settings to receive and send emails directly through your email provider.
            </AlertDescription>
          </Alert>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="sender-name">Sender Name</Label>
              <Input
                id="sender-name"
                placeholder="Support Team"
                value={config.sender_name || ''}
                onChange={(e) => updateConfig('sender_name', e.target.value)}
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="sender-email">Sender Email *</Label>
              <Input
                id="sender-email"
                type="email"
                placeholder="support@yourcompany.com"
                value={config.sender_email || ''}
                onChange={(e) => updateConfig('sender_email', e.target.value)}
                className="mt-1"
                required
              />
            </div>

            <div>
              <Label htmlFor="username">Username *</Label>
              <Input
                id="username"
                placeholder="Email username or full email"
                value={config.username || ''}
                onChange={(e) => updateConfig('username', e.target.value)}
                className="mt-1"
                required
              />
            </div>

            <div>
              <Label htmlFor="password">Password *</Label>
              <Input
                id="password"
                type="password"
                placeholder="Email password or app password"
                value={config.password || ''}
                onChange={(e) => updateConfig('password', e.target.value)}
                className="mt-1"
                required
              />
            </div>

            <div>
              <Label htmlFor="smtp-host">SMTP Host *</Label>
              <Input
                id="smtp-host"
                placeholder="smtp.gmail.com"
                value={config.smtp_host || ''}
                onChange={(e) => updateConfig('smtp_host', e.target.value)}
                className="mt-1"
                required
              />
            </div>

            <div>
              <Label htmlFor="smtp-port">SMTP Port</Label>
              <Input
                id="smtp-port"
                type="number"
                placeholder="587"
                value={config.smtp_port || 587}
                onChange={(e) => updateConfig('smtp_port', parseInt(e.target.value) || 587)}
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="imap-host">IMAP Host *</Label>
              <Input
                id="imap-host"
                placeholder="imap.gmail.com"
                value={config.imap_host || ''}
                onChange={(e) => updateConfig('imap_host', e.target.value)}
                className="mt-1"
                required
              />
            </div>

            <div>
              <Label htmlFor="imap-port">IMAP Port</Label>
              <Input
                id="imap-port"
                type="number"
                placeholder="993"
                value={config.imap_port || 993}
                onChange={(e) => updateConfig('imap_port', parseInt(e.target.value) || 993)}
                className="mt-1"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <Button 
              onClick={saveConfig}
              disabled={isLoading || !config.sender_email?.trim() || !config.smtp_host?.trim() || !config.imap_host?.trim()}
              size="sm"
            >
              {isLoading ? 'Saving...' : 'Save Configuration'}
            </Button>
            {isSaved && (
              <div className="flex items-center text-green-600 text-sm">
                <CheckCircle className="w-4 h-4 mr-1" />
                Saved
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {isSaved && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Clock className="w-5 h-5" />
              <span>Auto-Reply Settings</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center space-x-2">
              <Switch
                id="auto-reply-enabled"
                checked={config.auto_reply_enabled || false}
                onCheckedChange={(checked) => updateConfig('auto_reply_enabled', checked)}
              />
              <Label htmlFor="auto-reply-enabled">
                Enable automatic replies to unanswered emails
              </Label>
            </div>

            {config.auto_reply_enabled && (
              <div className="space-y-2">
                <Label htmlFor="auto-reply-delay">Delay before auto-reply</Label>
                <Select
                  value={(config.auto_reply_delay_minutes || 60).toString()}
                  onValueChange={(value) => updateConfig('auto_reply_delay_minutes', parseInt(value))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="15">15 minutes</SelectItem>
                    <SelectItem value="30">30 minutes</SelectItem>
                    <SelectItem value="60">1 hour</SelectItem>
                    <SelectItem value="120">2 hours</SelectItem>
                    <SelectItem value="240">4 hours</SelectItem>
                    <SelectItem value="480">8 hours</SelectItem>
                    <SelectItem value="1440">24 hours</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-sm text-gray-600">
                  Automatic replies will be sent after this delay if no manual reply has been sent
                </p>
              </div>
            )}

            {config.auto_reply_enabled && (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Auto-replies use AI to generate responses based on your knowledge base and will be sent automatically. Monitor your inbox to ensure quality.
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      {isSaved && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Mail className="w-5 h-5" />
              <span>Auto-Close Conversations</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center space-x-2">
              <Switch
                id="auto-close-enabled"
                checked={config.auto_close_enabled || false}
                onCheckedChange={(checked) => updateConfig('auto_close_enabled', checked)}
              />
              <Label htmlFor="auto-close-enabled">
                Automatically mark conversations as resolved
              </Label>
            </div>

            {config.auto_close_enabled && (
              <div className="space-y-2">
                <Label htmlFor="auto-close-duration">Auto-close after</Label>
                <Select
                  value={(config.auto_close_duration || 1440).toString()}
                  onValueChange={(value) => updateConfig('auto_close_duration', parseInt(value))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="60">1 hour</SelectItem>
                    <SelectItem value="240">4 hours</SelectItem>
                    <SelectItem value="480">8 hours</SelectItem>
                    <SelectItem value="720">12 hours</SelectItem>
                    <SelectItem value="1440">24 hours</SelectItem>
                    <SelectItem value="2880">48 hours</SelectItem>
                    <SelectItem value="4320">72 hours</SelectItem>
                    <SelectItem value="10080">1 week</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-sm text-gray-600">
                  Conversations will be automatically marked as resolved after this period of inactivity
                </p>
              </div>
            )}

            <div className="flex gap-2">
              <Button 
                onClick={saveConfig}
                disabled={isLoading}
                size="sm"
                variant="outline"
              >
                {isLoading ? 'Saving...' : 'Update Settings'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};