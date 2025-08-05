import { useWorkspace } from '@/contexts/WorkspaceContext';

export type WorkspaceRole = 'admin' | 'agent' | 'viewer';

interface PermissionConfig {
  canViewTeamManagement: boolean;
  canViewSubscription: boolean;
  canViewWorkspaceSettings: boolean;
  canViewChannels: boolean;
  canViewWorkflows: boolean;
  canInviteMembers: boolean;
  canManageMembers: boolean;
}

export function usePermissions(): PermissionConfig {
  const { workspace } = useWorkspace();
  const userRole = workspace?.userRole as WorkspaceRole;

  const isAdmin = userRole === 'admin';
  const isAgent = userRole === 'agent';

  return {
    canViewTeamManagement: isAdmin,
    canViewSubscription: isAdmin,
    canViewWorkspaceSettings: isAdmin,
    canViewChannels: isAdmin || isAgent,
    canViewWorkflows: isAdmin || isAgent,
    canInviteMembers: isAdmin,
    canManageMembers: isAdmin
  };
}