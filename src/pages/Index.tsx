
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { useIsMobile } from "@/hooks/use-mobile";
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
import { ChatWidget } from "@/components/chat-widget/ChatWidget";
import AIChatAssistant from "@/components/AIChatAssistant";
import { Button } from "@/components/ui/button";
import { Menu, X } from "lucide-react";

export type PageType =
  | 'dashboard'
  | 'knowledge-base'
  | 'inbox'
  | 'channels'
  | 'ai-agent'
  | 'playground'
  | 'workflows'
  | 'contacts'
  | 'superadmin'
  | 'settings'
  | 'channels-chat'
  | 'channels-email'
  | 'channels-whatsapp';

const Index = () => {
  const { user, loading } = useAuth();
  const { workspace } = useWorkspace();
  const isMobile = useIsMobile();
  const [currentPage, setCurrentPage] = useState<PageType>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState('profile');

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthForm />;
  }

  const renderCurrentPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard onPageChange={handlePageChange} />;
      case 'knowledge-base':
        return <KnowledgeBase />;
      case 'inbox':
        return <Inbox />;
      case 'channels':
        return <Channels />;
      case 'channels-chat':
        return <Channels initialTab="chat" />;
      case 'channels-email':
        return <Channels initialTab="email" />;
      case 'channels-whatsapp':
        return <Channels initialTab="whatsapp" />;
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

  const handlePageChange = (page: PageType) => {
    if (page === 'settings') {
      setSettingsTab('subscription');
    }
    setCurrentPage(page);
    if (isMobile) {
      setMobileMenuOpen(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Mobile Header */}
      {isMobile && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-slate-900 border-b border-slate-700 h-16 flex items-center justify-between px-4">
          <img
            src="/lovable-uploads/91f2f6dc-e0d0-41b5-8a98-b8c933d5cd42.png"
            alt="Logo"
            className="h-8 object-contain"
          />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="text-white hover:bg-slate-800"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </Button>
        </div>
      )}

      <div className={isMobile ? "pt-16" : "flex"}>
        <Sidebar
          currentPage={currentPage}
          onPageChange={handlePageChange}
          collapsed={sidebarCollapsed}
          onCollapsedChange={setSidebarCollapsed}
          mobileMenuOpen={mobileMenuOpen}
          onMobileMenuClose={() => setMobileMenuOpen(false)}
        />
        <div className={`flex-1 transition-all duration-300 ${isMobile
          ? 'w-full'
          : sidebarCollapsed
            ? 'ml-16'
            : 'ml-64'
          }`}>
          <main className="p-4 md:p-6 min-h-screen">
            {renderCurrentPage()}
          </main>
        </div>
      </div>

      {/* Mobile Overlay */}
      {isMobile && mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-20"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
      <AIChatAssistant onPageChange={handlePageChange} />
    </div>
  );
};

export default Index;
