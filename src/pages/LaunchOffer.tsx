import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { AuthForm } from "@/components/auth/AuthForm";
import { Sidebar } from "@/components/layout/Sidebar";
import { Dashboard } from "@/components/pages/Dashboard";
import { KnowledgeBase } from "@/components/pages/KnowledgeBase";
import { Inbox } from "@/components/pages/Inbox";
import { Channels } from "@/components/pages/Channels";
import { AIAgent } from "@/components/pages/AIAgent";
import { Playground } from "@/components/pages/Playground";
import { Workflows } from "@/components/pages/Workflows";
import { Contacts } from "@/components/pages/Contacts";
import { Settings } from "@/components/pages/Settings";
import { Superadmin } from "@/components/pages/Superadmin";

export type PageType = 'dashboard' | 'knowledge-base' | 'inbox' | 'channels' | 'ai-agent' | 'playground' | 'workflows' | 'contacts' | 'superadmin' | 'settings';

const LaunchOffer = () => {
  const { user, loading } = useAuth();
  const { workspace } = useWorkspace();
  const [currentPage, setCurrentPage] = useState<PageType>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [settingsTab, setSettingsTab] = useState('profile');

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthForm isLaunchOffer={true} />;
  }

  const renderCurrentPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard />;
      case 'knowledge-base':
        return <KnowledgeBase />;
      case 'inbox':
        return <Inbox />;
      case 'channels':
        return <Channels />;
      case 'ai-agent':
        return <AIAgent />;
      case 'playground':
        return <Playground />;
      case 'workflows':
        return <Workflows />;
      case 'contacts':
        return <Contacts />;
      case 'superadmin':
        return <Superadmin />;
      case 'settings':
        return <Settings activeTab={settingsTab} />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="flex">
        <Sidebar 
          currentPage={currentPage} 
          onPageChange={(page) => {
            if (page === 'settings') {
              setSettingsTab('subscription');
            }
            setCurrentPage(page);
          }}
          collapsed={sidebarCollapsed}
          onCollapsedChange={setSidebarCollapsed}
        />
        <div className={`flex-1 transition-all duration-300 ${sidebarCollapsed ? 'ml-16' : 'ml-64'}`}>
          <main className="p-6">
            {renderCurrentPage()}
          </main>
        </div>
      </div>
    </div>
  );
};

export default LaunchOffer;