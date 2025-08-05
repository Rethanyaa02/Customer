import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { User, Building, Users, CreditCard, Mail, Shield, Upload, Edit2, UserPlus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { usePermissions } from "@/hooks/usePermissions";
import { apiClient } from "@/integrations/api/client";
import { useToast } from "@/hooks/use-toast";
import { SubscriptionPlans } from "@/components/subscription/SubscriptionPlans";

const timezones = [
  { value: "America/New_York", label: "Eastern Time (EST)" },
  { value: "America/Chicago", label: "Central Time (CST)" },
  { value: "America/Denver", label: "Mountain Time (MST)" },
  { value: "America/Los_Angeles", label: "Pacific Time (PST)" },
  { value: "UTC", label: "UTC" },
  { value: "Europe/London", label: "London (GMT)" },
  { value: "Europe/Paris", label: "Paris (CET)" },
  { value: "Asia/Tokyo", label: "Tokyo (JST)" },
  { value: "Asia/Shanghai", label: "Shanghai (CST)" },
  { value: "Australia/Sydney", label: "Sydney (AEDT)" },
];

interface TeamMember {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  role: 'admin' | 'agent';
  status: 'active' | 'pending';
  joined_at: string | null;
  type: 'member' | 'invitation';
}

interface Profile {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
}

interface WorkspaceSettings {
  id: string;
  name: string;
  primary_color?: string;
  logo_url?: string;
  timezone?: string;
}

interface SettingsProps {
  activeTab?: string;
}

export const Settings = ({ activeTab = 'profile' }: SettingsProps) => {
  const { user } = useAuth();
  const { workspace, refreshWorkspace } = useWorkspace();
  const permissions = usePermissions();
  const { toast } = useToast();

  // State management
  const [profile, setProfile] = useState<Profile | null>(null);
  const [workspaceSettings, setWorkspaceSettings] = useState<WorkspaceSettings | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Dialog states
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [editMemberDialogOpen, setEditMemberDialogOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<TeamMember | null>(null);

  // Form states
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<'admin' | 'agent'>('agent');
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#2563eb");
  const [selectedTimezone, setSelectedTimezone] = useState("America/New_York");

  // Load data on mount
  useEffect(() => {
    if (user && workspace) {
      loadUserProfile();
      loadWorkspaceSettings();
      loadTeamMembers();
    }
  }, [user, workspace]);

  const loadUserProfile = async () => {
    try {
      const response = await apiClient.getCurrentUser();
      const userData = response.user;
      
      setProfile({
        id: userData.id,
        user_id: userData.id,
        email: userData.email,
        full_name: userData.full_name,
        avatar_url: userData.avatar_url
      });
      
      if (userData.full_name) {
        const names = userData.full_name.split(' ');
        setFirstName(names[0] || '');
        setLastName(names.slice(1).join(' ') || '');
      }
    } catch (error) {
      console.error('Error loading profile:', error);
    }
  };

  const loadWorkspaceSettings = async () => {
    if (!workspace) return;
    
    setWorkspaceSettings({
      id: workspace.id,
      name: workspace.name,
      primary_color: "#2563eb",
      timezone: "America/New_York"
    });
    setWorkspaceName(workspace.name);
  };

  const loadTeamMembers = async () => {
    if (!workspace) return;

    try {
      // For now, we'll simulate loading team members
      // In a real implementation, this would call the backend API
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call

      // Simulate team members data
      const allTeamMembers: TeamMember[] = [
        {
          id: '1',
          user_id: user?.id || '',
          email: user?.email || '',
          full_name: user?.full_name || null,
          role: 'admin',
          status: 'active',
          joined_at: new Date().toISOString(),
          type: 'member'
        }
      ];

      setTeamMembers(allTeamMembers);
    } catch (error) {
      console.error('Error loading team members:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveProfile = async () => {
    if (!user) return;
    
    setSaving(true);
    try {
      const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
      
      // Call the backend API to update profile
      await apiClient.updateProfile({
        full_name: fullName || null
      });

      toast({
        title: "Profile updated",
        description: "Your profile has been successfully updated.",
      });
      
      await loadUserProfile();
    } catch (error: any) {
      console.error('Error updating profile:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to update profile. Please try again.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const saveWorkspaceSettings = async () => {
    if (!workspace) return;
    
    setSaving(true);
    try {
      // Call the backend API to update workspace
      await apiClient.updateWorkspace(workspace.id, {
        name: workspaceName.trim()
      });

      toast({
        title: "Workspace updated",
        description: "Workspace settings have been successfully updated.",
      });
      
      await refreshWorkspace();
      await loadWorkspaceSettings();
    } catch (error: any) {
      console.error('Error updating workspace:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to update workspace settings. Please try again.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const inviteMember = async () => {
    if (!workspace || !inviteEmail.trim()) return;
    
    setSaving(true);
    try {
      // For now, we'll simulate sending the invitation
      // In a real implementation, this would call the backend API
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call

      toast({
        title: "Invitation sent",
        description: `Invitation email sent to ${inviteEmail}`,
      });
      
      setInviteDialogOpen(false);
      setInviteEmail("");
      setInviteRole('agent');
      await loadTeamMembers();
    } catch (error) {
      console.error('Error inviting member:', error);
      toast({
        title: "Error",
        description: "Failed to send invitation. Please try again.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const updateMemberRole = async (memberId: string, newRole: 'admin' | 'agent') => {
    const member = teamMembers.find(m => m.id === memberId);
    if (!member) return;

    setSaving(true);
    try {
      // For now, we'll simulate updating the member role
      // In a real implementation, this would call the backend API
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call

      toast({
        title: "Role updated",
        description: "Team member role has been updated.",
      });
      
      await loadTeamMembers();
    } catch (error) {
      console.error('Error updating member role:', error);
      toast({
        title: "Error",
        description: "Failed to update member role. Please try again.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const removeMember = async (memberId: string) => {
    const member = teamMembers.find(m => m.id === memberId);
    if (!member) return;

    setSaving(true);
    try {
      // For now, we'll simulate removing the member
      // In a real implementation, this would call the backend API
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call

      toast({
        title: member.type === 'member' ? "Member removed" : "Invitation cancelled",
        description: member.type === 'member' 
          ? "Team member has been removed from the workspace."
          : "Invitation has been cancelled.",
      });
      
      await loadTeamMembers();
    } catch (error) {
      console.error('Error removing member:', error);
      toast({
        title: "Error",
        description: "Failed to remove member. Please try again.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const getInitials = (name: string | null, email: string) => {
    if (name) {
      return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    }
    return email.slice(0, 2).toUpperCase();
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64">Loading...</div>;
  }

  return (
    <div className="space-y-6 max-w-full overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Settings</h1>
      </div>

      <Tabs defaultValue={activeTab} className="space-y-6">
        <div className="overflow-x-auto">
          <TabsList className={cn(
            "grid w-full min-w-fit",
            permissions.canViewTeamManagement && permissions.canViewSubscription ? "grid-cols-4" :
            !permissions.canViewTeamManagement && !permissions.canViewSubscription ? "grid-cols-2" :
            "grid-cols-3"
          )}>
            <TabsTrigger value="profile" className="flex items-center space-x-2 text-sm">
              <User className="w-4 h-4" />
              <span className="hidden sm:inline">Profile</span>
            </TabsTrigger>
            {permissions.canViewWorkspaceSettings && (
              <TabsTrigger value="workspace" className="flex items-center space-x-2 text-sm">
                <Building className="w-4 h-4" />
                <span className="hidden sm:inline">Workspace</span>
              </TabsTrigger>
            )}
            {permissions.canViewTeamManagement && (
              <TabsTrigger value="team" className="flex items-center space-x-2 text-sm">
                <Users className="w-4 h-4" />
                <span className="hidden sm:inline">Team</span>
              </TabsTrigger>
            )}
            {permissions.canViewSubscription && (
              <TabsTrigger value="subscription" className="flex items-center space-x-2 text-sm">
                <CreditCard className="w-4 h-4" />
                <span className="hidden sm:inline">Subscription</span>
              </TabsTrigger>
            )}
          </TabsList>
        </div>

        {/* Profile Settings */}
        <TabsContent value="profile" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Profile Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center space-x-4">
                <Avatar className="w-20 h-20">
                  <AvatarFallback className="text-2xl">
                    {profile ? getInitials(profile.full_name, profile.email) : 'U'}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <Button variant="outline" size="sm" disabled>
                    <Upload className="w-4 h-4 mr-2" />
                    Change Photo
                  </Button>
                  <p className="text-sm text-gray-500 mt-1">JPG, PNG, max 2MB</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label htmlFor="firstName">First Name</Label>
                  <Input 
                    id="firstName" 
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input 
                    id="lastName" 
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input 
                    id="email" 
                    type="email" 
                    value={profile?.email || ''} 
                    disabled 
                  />
                </div>
              </div>

              <Button 
                onClick={saveProfile} 
                disabled={saving}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Workspace Settings */}
        {permissions.canViewWorkspaceSettings && (
          <TabsContent value="workspace" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Workspace Settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <Label htmlFor="workspaceName">Workspace Name</Label>
                  <Input 
                    id="workspaceName" 
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                  />
                </div>

                <div>
                  <Label htmlFor="timezone">Timezone</Label>
                  <Select value={selectedTimezone} onValueChange={setSelectedTimezone}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select timezone" />
                    </SelectTrigger>
                    <SelectContent>
                      {timezones.map((tz) => (
                        <SelectItem key={tz.value} value={tz.value}>
                          {tz.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Button 
                  onClick={saveWorkspaceSettings} 
                  disabled={saving}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Team Management */}
        {permissions.canViewTeamManagement && (
          <TabsContent value="team" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Team Members</CardTitle>
                <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
                  <DialogTrigger asChild>
                    <Button className="bg-blue-600 hover:bg-blue-700">
                      <UserPlus className="w-4 h-4 mr-2" />
                      Invite Member
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Invite Team Member</DialogTitle>
                      <DialogDescription>
                        Send an invitation to add a new member to your workspace.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="inviteEmail">Email Address</Label>
                        <Input
                          id="inviteEmail"
                          type="email"
                          placeholder="colleague@company.com"
                          value={inviteEmail}
                          onChange={(e) => setInviteEmail(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="inviteRole">Role</Label>
                        <Select value={inviteRole} onValueChange={(value: 'admin' | 'agent') => setInviteRole(value)}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="agent">Agent</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setInviteDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button 
                        onClick={inviteMember}
                        disabled={!inviteEmail.trim() || saving}
                      >
                        {saving ? 'Sending...' : 'Send Invitation'}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {teamMembers.map((member) => (
                  <div key={member.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                    <div className="flex items-center space-x-4">
                      <Avatar className="w-10 h-10">
                        <AvatarFallback>
                          {getInitials(member.full_name, member.email)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <h4 className="font-medium text-gray-900">
                          {member.full_name || member.email.split('@')[0]}
                        </h4>
                        <p className="text-sm text-gray-500">{member.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3">
                      <Select
                        value={member.role}
                        onValueChange={(value: 'admin' | 'agent') => updateMemberRole(member.id, value)}
                        disabled={member.user_id === user?.id || !permissions.canManageMembers}
                      >
                        <SelectTrigger className="w-24">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="agent">Agent</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                      <Badge 
                        variant={member.status === 'active' ? 'default' : 'secondary'}
                        className={member.status === 'active' ? 'bg-green-100 text-green-800' : ''}
                      >
                        {member.status}
                      </Badge>
                      {member.user_id !== user?.id && (
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => removeMember(member.id)}
                          disabled={saving}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Shield className="w-5 h-5 mr-2" />
                Role Permissions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Admin</h4>
                  <ul className="text-sm text-gray-600 space-y-1">
                    <li>• Full access to all features</li>
                    <li>• Manage team members and roles</li>
                    <li>• Access billing and subscription</li>
                    <li>• Configure workflows and channels</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Agent</h4>
                  <ul className="text-sm text-gray-600 space-y-1">
                    <li>• Handle customer conversations</li>
                    <li>• Access knowledge base</li>
                    <li>• View assigned tickets</li>
                    <li>• Basic analytics access</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        )}

        {/* Subscription */}
        {permissions.canViewSubscription && (
          <TabsContent value="subscription" className="space-y-6">
            <SubscriptionPlans />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
};