
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Search, Upload, UserPlus, MoreVertical, Mail, Phone, MessageCircle, Loader2 } from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useToast } from "@/hooks/use-toast";
import { apiClient } from "@/integrations/api/client";

interface Contact {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  external_id?: string | null;
  tags: string[];
  status: 'active' | 'inactive';
  avatar_url?: string | null;
  metadata?: Record<string, any> | null;
  created_at: string;
  updated_at: string;
  total_interactions?: number;
  last_interaction?: string;
}

interface ContactInteraction {
  id: string;
  interaction_type: string;
  subject?: string | null;
  created_at: string;
  status: string;
  content?: string | null;
}

export const Contacts = () => {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [contactHistory, setContactHistory] = useState<ContactInteraction[]>([]);
  const [loading, setLoading] = useState(true);
  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const [csvData, setCsvData] = useState("");
  const [importing, setImporting] = useState(false);
  const { workspace } = useWorkspace();
  const { toast } = useToast();

  // Fetch contacts from database
  const fetchContacts = async () => {
    if (!workspace) return;
    
    try {
      const response = await apiClient.getContacts(workspace.id);
      
      // Transform data to include interaction counts and additional filtering
      const contactsWithStats = (response.contacts || [])
        .filter(contact => {
          // Extra client-side filtering to ensure we only show contacts with real contact info
          const hasRealContactInfo = contact.email || contact.phone;
          const isNotPureAnonymous = !contact.name.startsWith('Anonymous User'); // Allow WhatsApp users
          
          return hasRealContactInfo && isNotPureAnonymous;
        })
        .map(contact => ({
          ...contact,
          status: (contact.status as 'active' | 'inactive') || 'active',
          tags: contact.tags || [],
          metadata: contact.metadata || {},
          total_interactions: contact.total_interactions || 0,
          last_interaction: contact.updated_at
        })) as Contact[];
      
      setContacts(contactsWithStats);
      if (contactsWithStats.length > 0 && !selectedContact) {
        setSelectedContact(contactsWithStats[0]);
      }
    } catch (error) {
      console.error('Error fetching contacts:', error);
      toast({
        title: "Error",
        description: "Failed to load contacts",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Fetch contact interactions
  const fetchContactHistory = async (contactId: string) => {
    if (!workspace) return;
    
    try {
      const response = await apiClient.getConversations(workspace.id);
      const contactInteractions = (response.conversations || [])
        .filter(interaction => interaction.contact_id === contactId)
        .slice(0, 10);
      setContactHistory(contactInteractions);
    } catch (error) {
      console.error('Error fetching contact history:', error);
    }
  };

  // Handle CSV import
  const handleCsvImport = async () => {
    if (!workspace || !csvData.trim()) return;
    
    setImporting(true);
    try {
      // Call the real backend API to import contacts
      const result = await apiClient.importContacts(workspace.id, csvData);
      
      toast({
        title: "Import Successful",
        description: result.message,
      });
      
      setCsvImportOpen(false);
      setCsvData("");
      fetchContacts(); // Refresh contacts list
    } catch (error: any) {
      console.error('Error importing contacts:', error);
      toast({
        title: "Import Failed",
        description: error.message || "Failed to import contacts",
        variant: "destructive",
      });
    } finally {
      setImporting(false);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, [workspace]);

  useEffect(() => {
    if (selectedContact) {
      fetchContactHistory(selectedContact.id);
    }
  }, [selectedContact]);

  const filteredContacts = contacts.filter(contact =>
    contact.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (contact.email && contact.email.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  // Helper function to get contact initials
  const getContactInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  // Helper function to format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours} hours ago`;
    if (diffInHours < 48) return 'Yesterday';
    return date.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-full overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Contacts</h1>
        <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-2">
          <Dialog open={csvImportOpen} onOpenChange={setCsvImportOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <Upload className="w-4 h-4 mr-2" />
                Import CSV
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Import Contacts from CSV</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-gray-600 mb-2">
                    Paste your CSV data below. Expected format: Name, Email, Phone (one contact per line)
                  </p>
                  <Textarea
                    value={csvData}
                    onChange={(e) => setCsvData(e.target.value)}
                    placeholder="John Doe, john@example.com, 913234324
Michael Smith, michael@something.com, 423432423
Henry Boulard, henry.bbb@ewrew.dovm, 20408349"
                    rows={10}
                    className="font-mono text-sm"
                  />
                </div>
                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setCsvImportOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleCsvImport} disabled={importing || !csvData.trim()}>
                    {importing ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Importing...
                      </>
                    ) : (
                      'Import Contacts'
                    )}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
        {/* Contacts List */}
        <div className="lg:col-span-2 order-2 lg:order-1">
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <CardTitle>All Contacts ({filteredContacts.length})</CardTitle>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    placeholder="Search contacts..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 w-full sm:w-64"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {filteredContacts.length === 0 ? (
                 <div className="text-center py-8">
                  <UserPlus className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">No contacts with valid contact information found.</p>
                  <p className="text-sm text-gray-400 mt-2">Contacts with email, phone numbers, or WhatsApp users are shown here.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredContacts.map((contact) => (
                    <div
                      key={contact.id}
                      className={`p-4 border rounded-lg cursor-pointer transition-colors hover:bg-gray-50 ${
                        selectedContact?.id === contact.id ? 'border-blue-500 bg-blue-50' : 'border-gray-200'
                      }`}
                      onClick={() => setSelectedContact(contact)}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center space-x-4 min-w-0 flex-1">
                          <Avatar className="w-12 h-12 flex-shrink-0">
                            <AvatarFallback>{getContactInitials(contact.name)}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1">
                            <h3 className="font-medium text-gray-900 truncate">{contact.name}</h3>
                            {contact.email && (
                              <div className="flex items-center space-x-2 text-sm text-gray-500">
                                <Mail className="w-3 h-3 flex-shrink-0" />
                                <span className="truncate">{contact.email}</span>
                              </div>
                            )}
                            {contact.phone && (
                              <div className="flex items-center space-x-2 text-sm text-gray-500">
                                <Phone className="w-3 h-3 flex-shrink-0" />
                                <span>{contact.phone}</span>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col sm:items-end space-y-2">
                          <div className="flex flex-wrap gap-1">
                            {contact.tags.map((tag, index) => (
                              <Badge key={index} variant="outline" className="text-xs">
                                {tag}
                              </Badge>
                            ))}
                          </div>
                          <div className="text-sm text-gray-500">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                              <span>{contact.total_interactions || 0} interactions</span>
                              <span className="hidden sm:inline">•</span>
                              <span>{formatDate(contact.last_interaction || contact.created_at)}</span>
                            </div>
                          </div>
                          <Badge 
                            variant={contact.status === 'active' ? 'default' : 'secondary'}
                            className={`text-xs ${contact.status === 'active' ? 'bg-green-100 text-green-800' : ''}`}
                          >
                            {contact.status}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Contact Details */}
        <div className="lg:col-span-1 space-y-6 order-1 lg:order-2">
          {selectedContact ? (
            <>
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Contact Details</CardTitle>
                    <Button variant="ghost" size="sm">
                      <MoreVertical className="w-4 h-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="text-center">
                      <Avatar className="w-16 h-16 mx-auto mb-3">
                        <AvatarFallback className="text-lg">{getContactInitials(selectedContact.name)}</AvatarFallback>
                      </Avatar>
                      <h3 className="font-semibold text-lg">{selectedContact.name}</h3>
                      <div className="flex justify-center space-x-2 mt-2">
                        {selectedContact.tags.map((tag, index) => (
                          <Badge key={index} variant="outline" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3 pt-4">
                      {selectedContact.email && (
                        <div>
                          <label className="text-sm font-medium text-gray-600">Email</label>
                          <p className="text-sm text-gray-900">{selectedContact.email}</p>
                        </div>
                      )}
                      
                      {selectedContact.phone && (
                        <div>
                          <label className="text-sm font-medium text-gray-600">Phone</label>
                          <p className="text-sm text-gray-900">{selectedContact.phone}</p>
                        </div>
                      )}
                      
                      {selectedContact.external_id && (
                        <div>
                          <label className="text-sm font-medium text-gray-600">External ID</label>
                          <p className="text-sm text-gray-900">{selectedContact.external_id}</p>
                        </div>
                      )}
                      
                      <div>
                        <label className="text-sm font-medium text-gray-600">Total Interactions</label>
                        <p className="text-sm text-gray-900">{selectedContact.total_interactions || 0}</p>
                      </div>
                      
                      <div>
                        <label className="text-sm font-medium text-gray-600">Last Contact</label>
                        <p className="text-sm text-gray-900">{formatDate(selectedContact.last_interaction || selectedContact.created_at)}</p>
                      </div>
                      
                      <div>
                        <label className="text-sm font-medium text-gray-600">Status</label>
                        <Badge 
                          variant={selectedContact.status === 'active' ? 'default' : 'secondary'}
                          className={`text-xs ${selectedContact.status === 'active' ? 'bg-green-100 text-green-800' : ''}`}
                        >
                          {selectedContact.status}
                        </Badge>
                      </div>
                    </div>

                  </div>
                </CardContent>
              </Card>

              {/* Conversation History */}
              <Card>
                <CardHeader>
                  <CardTitle>Recent Activity</CardTitle>
                </CardHeader>
                <CardContent>
                  {contactHistory.length === 0 ? (
                    <div className="text-center py-4">
                      <p className="text-gray-500">No activity yet</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {contactHistory.map((item, index) => (
                        <div key={index} className="flex items-start space-x-3 text-sm">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                            item.interaction_type === 'email' ? 'bg-blue-100' :
                            item.interaction_type === 'chat' ? 'bg-green-100' : 'bg-orange-100'
                          }`}>
                            {item.interaction_type === 'email' ? <Mail className="w-4 h-4" /> :
                             item.interaction_type === 'chat' ? <MessageCircle className="w-4 h-4" /> : 
                             <Phone className="w-4 h-4" />}
                          </div>
                          <div className="flex-1">
                            <p className="text-gray-900 font-medium">{item.subject || 'No subject'}</p>
                            <div className="flex items-center justify-between mt-1">
                              <span className="text-gray-500">{formatDate(item.created_at)}</span>
                              <Badge variant="outline" className="text-xs">
                                {item.status}
                              </Badge>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent className="text-center py-8">
                <p className="text-gray-500">Select a contact to view details</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
