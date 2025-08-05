import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Copy, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { apiClient } from "@/integrations/api/client";

interface WhatsAppConfigData {
  phone_number_id: string;
  access_token: string;
  status: string;
  webhook_verify_token: string;
}

export const WhatsAppConfig = () => {
  const { toast } = useToast();
  const { workspace } = useWorkspace();
  const [config, setConfig] = useState<WhatsAppConfigData | null>(null);
  const [formData, setFormData] = useState({
    phone_number_id: '',
    access_token: ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Load existing configuration
  useEffect(() => {
    if (workspace?.id) {
      loadWhatsAppConfig();
    }
  }, [workspace?.id]);

  const loadWhatsAppConfig = async () => {
    setIsLoading(true);
    try {
      const result = await apiClient.getWhatsAppConfig(workspace?.id);
      if (result.config) {
        setConfig(result.config);
        setFormData({
          phone_number_id: result.config.phone_number_id || '',
          access_token: result.config.access_token || ''
        });
      }
    } catch (error) {
      console.error('Error loading WhatsApp config:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const saveWhatsAppConfig = async () => {
    if (!workspace?.id || !formData.phone_number_id || !formData.access_token) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive"
      });
      return;
    }

    setIsSaving(true);
    try {
      const result = await apiClient.updateWhatsAppConfig(workspace.id, {
        phone_number_id: formData.phone_number_id,
        access_token: formData.access_token,
        status: 'active'
      });

      setConfig(result.config);
      toast({
        title: "Configuration saved",
        description: "Your WhatsApp Business integration has been configured successfully"
      });
    } catch (error: any) {
      console.error('Error saving WhatsApp config:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to save WhatsApp configuration",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied to clipboard",
      description: `${label} has been copied to your clipboard`
    });
  };

  const getWebhookUrl = () => {
    const currentDomain = window.location.origin;
    return `${currentDomain}/api/whatsapp/${workspace?.id}/webhook`;
  };

  if (isLoading) {
    return <div className="text-sm text-gray-600">Loading WhatsApp configuration...</div>;
  }

  return (
    <div className="space-y-6">
      {!config ? (
        // Configuration form
        <div className="space-y-4">
          <div className="text-sm text-gray-600 space-y-2">
            <p>Connect your WhatsApp Business account to enable AI-powered customer support through WhatsApp.</p>
            <div className="bg-blue-50 p-3 rounded-lg">
              <p className="text-sm font-medium text-blue-900">Setup Instructions:</p>
              <ol className="list-decimal list-inside mt-2 space-y-1 text-sm text-blue-800">
                <li>Create a WhatsApp Business App in the Meta for Developers console</li>
                <li>Get your Phone Number ID from the WhatsApp Business API setup</li>
                <li>Generate a permanent access token with the required permissions</li>
                <li>Enter the details below to complete the integration</li>
              </ol>
            </div>
          </div>

          <div className="grid gap-4">
            <div>
              <Label htmlFor="phone-number-id">Phone Number ID *</Label>
              <Input
                id="phone-number-id"
                placeholder="Enter your WhatsApp Phone Number ID"
                value={formData.phone_number_id}
                onChange={(e) => setFormData({ ...formData, phone_number_id: e.target.value })}
              />
              <p className="text-xs text-gray-500 mt-1">
                This is the Phone Number ID from your WhatsApp Business API setup
              </p>
            </div>

            <div>
              <Label htmlFor="access-token">Access Token *</Label>
              <Input
                id="access-token"
                type="password"
                placeholder="Enter your WhatsApp Business API access token"
                value={formData.access_token}
                onChange={(e) => setFormData({ ...formData, access_token: e.target.value })}
              />
              <p className="text-xs text-gray-500 mt-1">
                Your permanent access token with messaging permissions
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <Button 
              onClick={saveWhatsAppConfig} 
              disabled={isSaving || !formData.phone_number_id || !formData.access_token}
            >
              {isSaving ? 'Saving...' : 'Save Configuration'}
            </Button>
          </div>
        </div>
      ) : (
        // Configuration complete - show webhook details
        <div className="space-y-4">
          <div className="flex items-center space-x-2 text-green-600">
            <CheckCircle className="w-5 h-5" />
            <span className="font-medium">WhatsApp Business Connected</span>
          </div>

          <div className="text-sm text-gray-600">
            Your WhatsApp Business integration is active. Use the webhook details below to complete the setup in your Meta for Developers console.
          </div>

          <div className="space-y-4">
            <div className="bg-gray-50 p-4 rounded-lg space-y-3">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label className="text-sm font-medium">Webhook URL</Label>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => copyToClipboard(getWebhookUrl(), 'Webhook URL')}
                  >
                    <Copy className="w-4 h-4 mr-2" />
                    Copy
                  </Button>
                </div>
                <code className="text-xs text-gray-600 break-all block bg-white p-2 rounded border">
                  {getWebhookUrl()}
                </code>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label className="text-sm font-medium">Verify Token</Label>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => copyToClipboard(config.webhook_verify_token, 'Verify Token')}
                  >
                    <Copy className="w-4 h-4 mr-2" />
                    Copy
                  </Button>
                </div>
                <code className="text-xs text-gray-600 break-all block bg-white p-2 rounded border">
                  {config.webhook_verify_token}
                </code>
              </div>
            </div>

            <div className="bg-blue-50 p-3 rounded-lg">
              <p className="text-sm font-medium text-blue-900">Next Steps:</p>
              <ol className="list-decimal list-inside mt-2 space-y-1 text-sm text-blue-800">
                <li>Go to your WhatsApp Business App in Meta for Developers</li>
                <li>Navigate to WhatsApp → Configuration → Webhooks</li>
                <li>Add the webhook URL and verify token above</li>
                <li>Subscribe to the "messages" webhook field</li>
                <li>Test your integration by sending a message to your WhatsApp number</li>
              </ol>
            </div>

            <div className="pt-4 border-t border-gray-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Current Configuration</p>
                  <p className="text-xs text-gray-500">Phone Number ID: {config.phone_number_id}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setConfig(null)}
                >
                  Edit Configuration
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};