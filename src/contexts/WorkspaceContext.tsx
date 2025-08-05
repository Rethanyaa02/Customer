import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { apiClient } from '@/integrations/api/client';

interface WorkspaceData {
  id: string;
  name: string;
  assistant_id: string | null;
  vector_store_id: string | null;
  credits: number | null;
  subscription_plan: string | null;
  subscription_end: string | null;
  userRole?: string;
}

interface WorkspaceContextType {
  workspace: WorkspaceData | null;
  loading: boolean;
  refreshWorkspace: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchWorkspace = async () => {
    if (!user) {
      console.log('WorkspaceContext: No user, setting workspace to null');
      setWorkspace(null);
      setLoading(false);
      return;
    }

    try {
      console.log('WorkspaceContext: Fetching workspaces for user:', user.id);
      // Get user's workspaces
      const { workspaces } = await apiClient.getWorkspaces();
      console.log('WorkspaceContext: Workspaces response:', workspaces);
      
      if (workspaces.length === 0) {
        console.error('WorkspaceContext: No workspace found for user');
        setWorkspace(null);
        setLoading(false);
        return;
      }

      // Use the first workspace for now
      const workspaceData = workspaces[0];
      console.log('WorkspaceContext: Using workspace:', workspaceData);
      setWorkspace({
        id: workspaceData.id,
        name: workspaceData.name,
        assistant_id: workspaceData.assistant_id,
        vector_store_id: workspaceData.vector_store_id,
        credits: workspaceData.credits,
        subscription_plan: workspaceData.subscription_plan,
        subscription_end: workspaceData.subscription_end,
        userRole: workspaceData.role
      });
    } catch (error) {
      console.error('WorkspaceContext: Error fetching workspace:', error);
      setWorkspace(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkspace();
  }, [user]);

  const refreshWorkspace = async () => {
    setLoading(true);
    await fetchWorkspace();
  };

  return (
    <WorkspaceContext.Provider value={{ workspace, loading, refreshWorkspace }}>
      {children}
    </WorkspaceContext.Provider>  
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (context === undefined) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return context;
}