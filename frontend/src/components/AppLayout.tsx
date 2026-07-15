import React, { useState } from 'react';
import {
  ShieldAlert, Activity, Network, KeyRound, BrainCircuit, Settings, LogOut, User, AlertTriangle, Menu, X,
} from 'lucide-react';
import { NotificationCenter } from './NotificationCenter';
import { useAuth } from '../services/AuthContext';

interface AppLayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  healthScore: number;
  backendOnline?: boolean;
}

const menuItems = [
  { id: 'command-center', label: 'Command Center', icon: Activity },
  { id: 'dashboard', label: 'Executive Dashboard', icon: ShieldAlert },
  { id: 'incidents', label: 'Incident Timeline', icon: AlertTriangle },
  { id: 'lineage', label: 'Graph Explorer', icon: Network },
  { id: 'approvals', label: 'Approval Gates', icon: KeyRound },
  { id: 'memory', label: 'Enterprise Memory', icon: BrainCircuit },
  { id: 'admin', label: 'Settings', icon: Settings },
];

export const AppLayout: React.FC<AppLayoutProps> = ({
  children, activeTab, setActiveTab, healthScore, backendOnline = false,
}) => {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const activeLabel = menuItems.find(m => m.id === activeTab)?.label ?? 'PRISM';

  const healthColor = healthScore >= 80 ? 'bg-emerald-500' : healthScore >= 60 ? 'bg-amber-500' : 'bg-red-500';
  const healthTextColor = healthScore >= 80
    ? 'bg-emerald-950 text-emerald-400 border-emerald-800'
    : healthScore >= 60
    ? 'bg-amber-950 text-amber-400 border-amber-800'
    : 'bg-red-950 text-red-400 border-red-800';

  const sidebarContent = (
    <>
      <div className="p-5 border-b border-zinc-800/60 flex items-center space-x-3">
        <div className="h-8 w-8 brand-gradient rounded-lg flex items-center justify-center glow-indigo flex-shrink-0">
          <span className="font-bold text-white text-sm">P</span>
        </div>
        <div>
          <h1 className="font-semibold text-sm tracking-widest text-white uppercase">PRISM</h1>
          <span className="text-[9px] text-zinc-400 font-mono">Autonomous Intelligence</span>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto" role="navigation" aria-label="Main navigation">
        {menuItems.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => { setActiveTab(id); setSidebarOpen(false); }}
              role="tab"
              aria-selected={active}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all duration-150 text-left ${
                active
                  ? 'bg-zinc-800/80 text-white border-l-2 border-primary pl-2.5'
                  : 'text-zinc-400 hover:bg-zinc-900/50 hover:text-zinc-200'
              }`}
            >
              <Icon className={`h-4 w-4 flex-shrink-0 ${active ? 'text-primary' : ''}`} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-zinc-800/60">
        {user && (
          <div className="flex items-center space-x-3 px-3 py-2">
            <div className="h-7 w-7 rounded-full bg-zinc-800 flex items-center justify-center">
              <User className="h-3.5 w-3.5 text-zinc-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-medium text-zinc-300 truncate">{user.full_name || user.username}</p>
              <p className="text-[9px] text-zinc-400 font-mono truncate">{user.email}</p>
            </div>
            <button
              onClick={logout}
              className="text-zinc-500 hover:text-red-400 transition-colors"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-zinc-800/60 bg-zinc-950/30 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[9px] text-zinc-400 uppercase tracking-wider">Platform Health</span>
          <span className={`text-[9px] px-1.5 py-0.5 rounded border font-mono ${healthTextColor}`}>
            {healthScore}%
          </span>
        </div>
        <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-700 rounded-full ${healthColor}`}
            style={{ width: `${Math.max(healthScore, 5)}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[9px] text-zinc-500 font-mono">
          <span>v1.0.0</span>
          <div className={`flex items-center space-x-1 ${backendOnline ? 'text-emerald-500' : 'text-amber-500'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${backendOnline ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            <span>{backendOnline ? 'API Online' : 'Connecting...'}</span>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <div className="flex h-screen bg-[#09090b] text-[#fafafa] overflow-hidden">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-64 border-r border-zinc-800/60 bg-[#0c0c0e] flex-col flex-shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 border-r border-zinc-800/60 bg-[#0c0c0e] flex-col flex-shrink-0 transform transition-transform duration-200 lg:hidden ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex justify-end p-3">
          <button
            onClick={() => setSidebarOpen(false)}
            className="text-zinc-400 hover:text-white p-1"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {sidebarContent}
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-14 border-b border-zinc-800/60 bg-[#0c0c0e]/80 flex items-center justify-between px-4 lg:px-6 flex-shrink-0">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden text-zinc-400 hover:text-white p-1"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h2 className="text-sm font-semibold text-zinc-100">{activeLabel}</h2>
          </div>
          <div className="flex items-center space-x-4">
            <NotificationCenter />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6" role="main">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
