
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { usePermissions } from "@/hooks/usePermissions";
import { useIsMobile } from "@/hooks/use-mobile";
import { CreditsWallet } from "@/components/ui/wallet";
import { useState, useEffect } from "react";
import { apiClient } from "@/integrations/api/client";
import {
  BarChart3,
  FileText,
  MessageSquare,
  Settings,
  Zap,
  Users,
  Radio,
  PlayCircle,
  LogOut,
  Shield,
  GitBranch
} from "lucide-react";
import { PageType } from "@/pages/Index";

interface SidebarProps {
  currentPage: PageType;
  onPageChange: (page: PageType) => void;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  mobileMenuOpen?: boolean;
  onMobileMenuClose?: () => void;
}

const menuItems = [
  { id: 'dashboard' as PageType, label: 'Dashboard', icon: BarChart3, requiresPermission: null },
  { id: 'knowledge-base' as PageType, label: 'Knowledge Base', icon: FileText, requiresPermission: null },
  { id: 'inbox' as PageType, label: 'Inbox', icon: MessageSquare, requiresPermission: null },
  { id: 'channels' as PageType, label: 'Channels', icon: Radio, requiresPermission: 'canViewChannels' },
  { id: 'ai-agent' as PageType, label: 'AI Agent', icon: Zap, requiresPermission: null },
  { id: 'playground' as PageType, label: 'Playground', icon: PlayCircle, requiresPermission: null },
  { id: 'workflows' as PageType, label: 'Workflows', icon: GitBranch, requiresPermission: null },
  { id: 'contacts' as PageType, label: 'Contacts', icon: Users, requiresPermission: null },
  { id: 'superadmin' as PageType, label: 'Superadmin', icon: Shield, requiresPermission: null },
  { id: 'settings' as PageType, label: 'Settings', icon: Settings, requiresPermission: null },
] as const;

export const Sidebar = ({
  currentPage,
  onPageChange,
  collapsed,
  mobileMenuOpen = false,
  onMobileMenuClose
}: SidebarProps) => {
  const { user, signOut } = useAuth();
  const { workspace } = useWorkspace();
  const permissions = usePermissions();
  const isMobile = useIsMobile();
  const [profile, setProfile] = useState<{ full_name: string | null } | null>(null);

  useEffect(() => {
    if (user) {
      const loadProfile = async () => {
        try {
          const response = await apiClient.getCurrentUser();
          setProfile({ full_name: response.user.full_name });
        } catch (error) {
          console.error('Error loading profile:', error);
        }
      };
      loadProfile();
    }
  }, [user]);
  const handlePageChange = (page: PageType) => {
    onPageChange(page);
    if (isMobile && onMobileMenuClose) {
      onMobileMenuClose();
    }
  };

  if (isMobile) {
    return (
      <div className={cn(
        "fixed left-0 top-16 h-[calc(100vh-4rem)] bg-slate-900 border-r border-slate-700 transition-transform duration-300 z-30 w-64",
        mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex flex-col h-full">
          {/* Navigation */}
          <nav className="flex-1 p-0">
            <div className="space-y-0">
              {menuItems
                .filter((item) => {
                  // Hide superadmin for non-superadmin users
                  if (item.label === 'Superadmin' && user?.email !== 'contact@adya.ai') return false;
                  if (!item.requiresPermission) return true;
                  return permissions[item.requiresPermission as keyof typeof permissions];
                })
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <Button
                      key={item.id}
                      variant="ghost"
                      className={cn(
                        "w-full justify-start h-12 text-slate-300 hover:text-white hover:bg-slate-800 rounded-none border-b border-slate-800/50 px-4",
                        currentPage === item.id && "bg-blue-600 text-white hover:bg-blue-700 border-blue-500"
                      )}
                      onClick={() => handlePageChange(item.id)}
                    >
                      <Icon className="w-5 h-5 flex-shrink-0" />
                      <span className="ml-3 truncate font-medium">{item.label}</span>
                    </Button>
                  );
                })}
            </div>
          </nav>

          {/* Credits Wallet */}
          <CreditsWallet
            onUpgradeClick={() => handlePageChange('settings')}
          />

          {/* User section */}
          <div className="p-4 border-t border-slate-700">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-slate-600 rounded-full flex items-center justify-center">
                  <span className="text-xs text-white font-medium">
                    {user?.email?.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">
                    {profile?.full_name || user?.full_name || user?.email?.split('@')[0]}
                  </p>
                  <p className="text-xs text-slate-400 truncate capitalize">
                    {workspace?.userRole || 'Member'}
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={signOut}
                className="text-slate-400 hover:text-white p-1"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn(
      "fixed left-0 top-0 h-screen bg-slate-900 border-r border-slate-700 transition-all duration-300 z-30",
      collapsed ? "w-16" : "w-64"
    )}>
      <div className="flex flex-col h-full">
        {/* Logo */}
        <div className="border-b border-slate-700">
          <img
            src="/lovable-uploads/91f2f6dc-e0d0-41b5-8a98-b8c933d5cd42.png"
            alt="Logo"
            className="w-full h-16 object-contain p-2"
          />
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-0">
          <div className="space-y-0">
            {menuItems
              .filter((item) => {
                // Hide superadmin for non-superadmin users
                if (item.label === 'Superadmin' && user?.email !== 'contact@adya.ai') return false;
                // Filter menu items based on permissions
                if (!item.requiresPermission) return true;
                return permissions[item.requiresPermission as keyof typeof permissions];
              })
              .map((item) => {
                const Icon = item.icon;
                return (
                  <Button
                    key={item.id}
                    variant="ghost"
                    className={cn(
                      "w-full justify-start h-12 text-slate-300 hover:text-white hover:bg-slate-800 rounded-none border-b border-slate-800/50",
                      collapsed ? "px-4" : "px-4",
                      currentPage === item.id && "bg-blue-600 text-white hover:bg-blue-700 border-blue-500"
                    )}
                    onClick={() => handlePageChange(item.id)}
                  >
                    <Icon className="w-5 h-5 flex-shrink-0" />
                    {!collapsed && (
                      <span className="ml-3 truncate font-medium">{item.label}</span>
                    )}
                  </Button>
                );
              })}
          </div>
        </nav>

        {/* Credits Wallet */}
        {!collapsed && (
          <CreditsWallet
            onUpgradeClick={() => handlePageChange('settings')}
          />
        )}

        {/* User section */}
        <div className="p-4 border-t border-slate-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-slate-600 rounded-full flex items-center justify-center">
                <span className="text-xs text-white font-medium">
                  {user?.email?.charAt(0).toUpperCase()}
                </span>
              </div>
              {!collapsed && (
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">
                    {profile?.full_name || user?.full_name || user?.email?.split('@')[0]}
                  </p>
                  <p className="text-xs text-slate-400 truncate capitalize">
                    {workspace?.userRole || 'Member'}
                  </p>
                </div>
              )}
            </div>
            {!collapsed && (
              <Button
                variant="ghost"
                size="sm"
                onClick={signOut}
                className="text-slate-400 hover:text-white p-1"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
