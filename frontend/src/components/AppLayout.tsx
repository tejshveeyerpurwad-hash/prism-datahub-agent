import React from 'react';
import { 
  ShieldAlert, 
  Activity, 
  Network, 
  KeyRound, 
  BrainCircuit, 
  Terminal, 
  Coins 
} from 'lucide-react';

interface AppLayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  healthScore: number;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ 
  children, 
  activeTab, 
  setActiveTab, 
  healthScore 
}) => {
  const menuItems = [
    { id: 'dashboard', label: 'Executive Intelligence', icon: Activity },
    { id: 'incidents', label: 'Incident Timeline', icon: ShieldAlert },
    { id: 'lineage', label: 'Graph Explorer', icon: Network },
    { id: 'approvals', label: 'Approval Gates', icon: KeyRound },
    { id: 'memory', label: 'Enterprise Memory', icon: BrainCircuit },
  ];

  return (
    <div className="flex h-screen bg-[#09090b] text-[#fafafa] font-sans overflow-hidden">
      {/* Sidebar Navigation */}
      <aside className="w-64 border-r border-[#27272a] bg-[#0c0c0e] flex flex-col justify-between">
        <div>
          {/* Logo Header */}
          <div className="p-6 border-b border-[#27272a] flex items-center space-x-3">
            <div className="h-8 w-8 brand-gradient rounded flex items-center justify-center glow-indigo">
              <span className="font-semibold text-white text-base">P</span>
            </div>
            <div>
              <h1 className="font-semibold text-sm tracking-wide Outfit uppercase">PRISM</h1>
              <span className="text-[10px] text-zinc-500 font-mono">v1.0.0-hackathon</span>
            </div>
          </div>

          {/* Menu Items */}
          <nav className="p-4 space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-md text-xs font-medium transition-all duration-200 ${
                    isActive 
                      ? 'bg-zinc-800 text-white border-l-2 border-primary' 
                      : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${isActive ? 'text-primary' : ''}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Global Security / Status Indicator */}
        <div className="p-4 border-t border-[#27272a] bg-[#09090b]/50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] text-zinc-500 uppercase tracking-wider">Platform Health</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
              healthScore >= 85 ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' :
              healthScore >= 60 ? 'bg-amber-950 text-amber-400 border border-amber-800' :
              'bg-red-950 text-red-400 border border-red-800'
            }`}>
              {healthScore}%
            </span>
          </div>
          <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
            <div 
              className={`h-full transition-all duration-500 ${
                healthScore >= 85 ? 'bg-emerald-500' :
                healthScore >= 60 ? 'bg-amber-500' :
                'bg-red-500'
              }`}
              style={{ width: `${healthScore}%` }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between text-[9px] text-zinc-500 font-mono">
            <div className="flex items-center space-x-1">
              <Terminal className="h-3 w-3" />
              <span>GMS: Mock Mode</span>
            </div>
            <span>Docker Ready</span>
          </div>
        </div>
      </aside>

      {/* Main Panel Content container */}
      <main className="flex-1 flex flex-col overflow-hidden bg-background">
        <header className="h-16 border-b border-[#27272a] bg-[#0c0c0e] flex items-center justify-between px-8">
          <h2 className="text-sm font-semibold tracking-wide capitalize text-zinc-200">
            {menuItems.find(m => m.id === activeTab)?.label}
          </h2>
          <div className="flex items-center space-x-3 text-xs text-zinc-400">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>DataHub Agent Active</span>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto p-8">
          {children}
        </div>
      </main>
    </div>
  );
};
export default AppLayout;
