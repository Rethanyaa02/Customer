const API_BASE_URL = 'http://localhost:5000/api';

class ApiClient {
  private baseUrl: string;
  private token: string | null = null;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
    this.token = localStorage.getItem('auth_token');
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }

    const config: RequestInit = {
      ...options,
      headers,
    };

    try {
      const response = await fetch(url, config);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  // Authentication methods
  async sendOtp(email: string) {
    return this.request<{ message: string; isNewUser: boolean; otp?: string }>('/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  async verifyOtp(email: string, otp: string, userData?: any) {
    const response = await this.request<{ token: string; user: any }>('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, otp, userData }),
    });

    // Store token
    this.token = response.token;
    localStorage.setItem('auth_token', response.token);
    
    return response;
  }

  async getCurrentUser() {
    return this.request<{ user: any }>('/auth/me');
  }

  async updateProfile(profileData: any) {
    return this.request<{ user: any }>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    });
  }

  async signOut() {
    await this.request('/auth/signout', { method: 'POST' });
    this.token = null;
    localStorage.removeItem('auth_token');
  }

  // Workspace methods
  async getWorkspaces() {
    console.log('API Client: Getting workspaces');
    const result = await this.request<{ workspaces: any[] }>('/workspaces');
    console.log('API Client: Workspaces result:', result);
    return result;
  }

  async getWorkspace(workspaceId: string) {
    return this.request<{ workspace: any }>(`/workspaces/${workspaceId}`);
  }

  async createWorkspace(name: string) {
    return this.request<{ workspace: any }>('/workspaces', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  }

  async updateWorkspace(workspaceId: string, data: any) {
    return this.request<{ workspace: any }>(`/workspaces/${workspaceId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteWorkspace(workspaceId: string) {
    return this.request(`/workspaces/${workspaceId}`, {
      method: 'DELETE',
    });
  }

  // Contact methods
  async getContacts(workspaceId: string) {
    return this.request<{ contacts: any[] }>(`/contacts/${workspaceId}`);
  }

  async createContact(workspaceId: string, contactData: any) {
    return this.request<{ contact: any }>(`/contacts/${workspaceId}`, {
      method: 'POST',
      body: JSON.stringify(contactData),
    });
  }

  async updateContact(workspaceId: string, contactId: string, contactData: any) {
    return this.request<{ contact: any }>(`/contacts/${workspaceId}/${contactId}`, {
      method: 'PUT',
      body: JSON.stringify(contactData),
    });
  }

  async deleteContact(workspaceId: string, contactId: string) {
    return this.request(`/contacts/${workspaceId}/${contactId}`, {
      method: 'DELETE',
    });
  }

  async importContacts(workspaceId: string, csvData: string) {
    return this.request<{
      success: boolean;
      message: string;
      imported: number;
      skipped: number;
      contacts: Contact[];
    }>(`/contacts/${workspaceId}/import`, {
      method: 'POST',
      body: JSON.stringify({ csvData }),
    });
  }

  // Conversation methods
  async getConversations(workspaceId: string) {
    return this.request<{ interactions: any[] }>(`/conversations/${workspaceId}`);
  }

  async createConversation(workspaceId: string, conversationData: any) {
    return this.request<{ interaction: any }>(`/conversations/${workspaceId}`, {
      method: 'POST',
      body: JSON.stringify(conversationData),
    });
  }

  async updateConversation(workspaceId: string, interactionId: string, data: any) {
    return this.request<{ interaction: any }>(`/conversations/${workspaceId}/${interactionId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async getThreadConversations(workspaceId: string, threadId: string) {
    return this.request<{ interactions: any[] }>(`/conversations/${workspaceId}/thread/${threadId}`);
  }

  async createUserThread(workspaceId: string, threadData: any) {
    return this.request<{ thread: any }>(`/conversations/${workspaceId}/thread`, {
      method: 'POST',
      body: JSON.stringify(threadData),
    });
  }

  // Widget methods
  async getWidgetConfig(workspaceId: string) {
    return this.request<{ widget_config: any }>(`/widget/${workspaceId}`);
  }

  async updateWidgetConfig(workspaceId: string, configData: any) {
    return this.request<{ widget_config: any }>(`/widget/${workspaceId}`, {
      method: 'PUT',
      body: JSON.stringify(configData),
    });
  }

  // Email methods
  async getEmailConfig(workspaceId: string) {
    return this.request<{ config: any }>(`/email/${workspaceId}/config`);
  }

  async updateEmailConfig(workspaceId: string, configData: any) {
    return this.request<{ message: string; config: any }>(`/email/${workspaceId}/config`, {
      method: 'PUT',
      body: JSON.stringify(configData),
    });
  }

  async sendEmail(workspaceId: string, emailData: any) {
    return this.request<{ message: string; email_id: string }>(`/email/${workspaceId}/send`, {
      method: 'POST',
      body: JSON.stringify(emailData),
    });
  }

  // WhatsApp methods
  async getWhatsAppConfig(workspaceId: string) {
    return this.request<{ config: any }>(`/whatsapp/${workspaceId}/config`);
  }

  async updateWhatsAppConfig(workspaceId: string, configData: any) {
    return this.request<{ message: string; config: any }>(`/whatsapp/${workspaceId}/config`, {
      method: 'PUT',
      body: JSON.stringify(configData),
    });
  }

  async sendWhatsAppMessage(workspaceId: string, messageData: any) {
    return this.request<{ message: string; message_id: string }>(`/whatsapp/${workspaceId}/send`, {
      method: 'POST',
      body: JSON.stringify(messageData),
    });
  }

  // Knowledge Base methods
  async getKnowledgeBase(workspaceId: string) {
    return this.request<{ documents: any[] }>(`/knowledge-base/${workspaceId}`);
  }

  async uploadKnowledgeDocument(workspaceId: string, documentData: any) {
    return this.request<{ document: any }>(`/knowledge-base/${workspaceId}/upload`, {
      method: 'POST',
      body: JSON.stringify(documentData),
    });
  }

  async uploadKnowledgeFile(workspaceId: string, formData: FormData) {
    const token = this.token;
    if (!token) {
      throw new Error('No authentication token');
    }

    const response = await fetch(`${this.baseUrl}/ai/upload-knowledge-file`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to upload file');
    }

    return response.json();
  }

  async scrapeWebsite(workspaceId: string, url: string) {
    return this.request<{ success: boolean; file_id: string; name: string; url: string; title: string }>('/ai/scrape-website', {
      method: 'POST',
      body: JSON.stringify({ workspace_id: workspaceId, url }),
    });
  }

  // Workflow methods
  async getWorkflows(workspaceId: string) {
    return this.request<{ workflows: any[] }>(`/workflows/${workspaceId}`);
  }

  async createWorkflow(workspaceId: string, workflowData: any) {
    return this.request<{ workflow: any }>(`/workflows/${workspaceId}`, {
      method: 'POST',
      body: JSON.stringify(workflowData),
    });
  }

  // Health check
  async healthCheck() {
    return this.request<{ status: string; message: string }>('/health');
  }

  // AI Assistant methods
  async initializeAssistant(workspaceId: string, workspaceName: string) {
    return this.request<{ success: boolean; assistant_id: string; vector_store_id: string }>('/ai/initialize-assistant', {
      method: 'POST',
      body: JSON.stringify({ workspace_id: workspaceId, workspace_name: workspaceName }),
    });
  }

  async chatWithAssistant(workspaceId: string, message: string, threadId?: string) {
    return this.request<{ 
      success: boolean; 
      thread_id: string; 
      response: string;
    }>('/ai/chat-with-assistant', {
      method: 'POST',
      body: JSON.stringify({ 
        workspace_id: workspaceId, 
        message, 
        thread_id: threadId 
      }),
    });
  }
}

export const apiClient = new ApiClient(); 