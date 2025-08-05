import { Wallet, ArrowUp } from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { Button } from "./button";

interface CreditsWalletProps {
  onUpgradeClick?: () => void;
}

export const CreditsWallet = ({ onUpgradeClick }: CreditsWalletProps) => {
  const { workspace } = useWorkspace();
  
  const credits = workspace?.credits || 0;
  
  return (
    <div className="p-3 bg-slate-800 rounded-lg mx-4 mb-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center">
            <Wallet className="w-4 h-4 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-slate-400 truncate">AI Credits</p>
            <p className="text-sm font-semibold text-white">
              {credits.toLocaleString()}
            </p>
          </div>
        </div>
      </div>
      {onUpgradeClick && (
        <Button
          size="sm"
          variant="outline"
          onClick={onUpgradeClick}
          className="w-full h-6 text-xs bg-slate-700 border-slate-600 text-slate-300 hover:bg-slate-600 hover:text-white"
        >
          <ArrowUp className="w-3 h-3 mr-1" />
          Upgrade
        </Button>
      )}
    </div>
  );
};