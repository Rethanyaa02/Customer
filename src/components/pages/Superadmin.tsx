import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader } from "lucide-react";
import { format } from "date-fns";

interface UserData {
  user_id: string;
  email: string;
  full_name: string | null;
  created_at: string;
  workspace_name: string;
  subscription_plan: string | null;
  subscription_end: string | null;
  credits: number | null;
  total_messages: number;
  total_chats: number;
}

interface DashboardStats {
  totalUsers: number;
  activeSubscriptions: number;
  totalCreditsUsed: number;
  totalMessages: number;
}

export const Superadmin = () => {
  const { user } = useAuth();
  const [users, setUsers] = useState<UserData[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 0,
    activeSubscriptions: 0,
    totalCreditsUsed: 0,
    totalMessages: 0
  });
  const [loading, setLoading] = useState(true);

  // Check if user is superadmin
  const isSuperadmin = user?.email === 'contact@adya.ai';

  useEffect(() => {
    if (!isSuperadmin) return;
    
    fetchSuperadminData();
  }, [isSuperadmin]);

  const fetchSuperadminData = async () => {
    try {
      setLoading(true);

      // Fetch all users with their workspace and subscription data
      const { data: userData, error: userError } = await supabase
        .from('profiles')
        .select(`
          user_id,
          email,
          full_name,
          created_at
        `);

      if (userError) throw userError;

      // Fetch workspace data for each user
      const usersWithWorkspaces = await Promise.all(
        userData.map(async (profile) => {
          // Get workspace data
          const { data: workspace } = await supabase
            .from('workspaces')
            .select('id, name, subscription_plan, subscription_end, credits')
            .eq('owner_id', profile.user_id)
            .single();

          // Get message count
          const { count: messageCount } = await supabase
            .from('contact_interactions')
            .select('*', { count: 'exact', head: true })
            .in('workspace_id', workspace ? [workspace.id] : []);

          // Get unique chat count (unique thread_ids)
          const { data: chatData } = await supabase
            .from('contact_interactions')
            .select('thread_id')
            .in('workspace_id', workspace ? [workspace.id] : []);

          const uniqueChats = new Set(chatData?.map(chat => chat.thread_id).filter(Boolean)).size;

          return {
            ...profile,
            workspace_name: workspace?.name || 'No workspace',
            subscription_plan: workspace?.subscription_plan,
            subscription_end: workspace?.subscription_end,
            credits: workspace?.credits,
            total_messages: messageCount || 0,
            total_chats: uniqueChats
          };
        })
      );

      setUsers(usersWithWorkspaces);

      // Calculate stats
      const totalUsers = usersWithWorkspaces.length;
      const activeSubscriptions = usersWithWorkspaces.filter(u => 
        u.subscription_plan && u.subscription_plan !== 'none' && 
        (!u.subscription_end || new Date(u.subscription_end) > new Date())
      ).length;
      const totalCreditsUsed = usersWithWorkspaces.reduce((sum, u) => sum + (u.credits || 0), 0);
      const totalMessages = usersWithWorkspaces.reduce((sum, u) => sum + u.total_messages, 0);

      setStats({
        totalUsers,
        activeSubscriptions,
        totalCreditsUsed,
        totalMessages
      });

    } catch (error) {
      console.error('Error fetching superadmin data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getSubscriptionBadge = (plan: string | null, endDate: string | null) => {
    if (!plan || plan === 'none') {
      return <Badge variant="secondary">Free</Badge>;
    }

    const isExpired = endDate && new Date(endDate) < new Date();
    if (isExpired) {
      return <Badge variant="destructive">Expired</Badge>;
    }

    const badgeVariant = plan === 'explore' ? 'default' : plan === 'scale' ? 'secondary' : 'outline';
    return <Badge variant={badgeVariant}>{plan.charAt(0).toUpperCase() + plan.slice(1)}</Badge>;
  };

  if (!isSuperadmin) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Access denied. Superadmin privileges required.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Superadmin Dashboard</h1>
        <p className="text-muted-foreground">
          Overview of all users and platform metrics
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalUsers}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Subscriptions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeSubscriptions}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Credits</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalCreditsUsed.toLocaleString()}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Messages</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalMessages.toLocaleString()}</div>
          </CardContent>
        </Card>
      </div>

      {/* Users Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Users</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Workspace</TableHead>
                <TableHead>Subscription</TableHead>
                <TableHead>Credits</TableHead>
                <TableHead>Messages</TableHead>
                <TableHead>Chats</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead>Expires</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.user_id}>
                  <TableCell>
                    <div>
                      <div className="font-medium">{user.full_name || 'Unknown'}</div>
                      <div className="text-sm text-muted-foreground">{user.email}</div>
                    </div>
                  </TableCell>
                  <TableCell>{user.workspace_name}</TableCell>
                  <TableCell>
                    {getSubscriptionBadge(user.subscription_plan, user.subscription_end)}
                  </TableCell>
                  <TableCell>{user.credits?.toLocaleString() || 0}</TableCell>
                  <TableCell>{user.total_messages.toLocaleString()}</TableCell>
                  <TableCell>{user.total_chats.toLocaleString()}</TableCell>
                  <TableCell>{format(new Date(user.created_at), 'MMM dd, yyyy')}</TableCell>
                  <TableCell>
                    {user.subscription_end 
                      ? format(new Date(user.subscription_end), 'MMM dd, yyyy')
                      : 'N/A'
                    }
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};