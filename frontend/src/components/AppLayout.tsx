import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldAlert, Activity, Network, KeyRound, BrainCircuit, Settings,
  LogOut, User, Menu, X, Sparkles,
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
  { id: 'command-center', label: 'Command Center', icon: Activity, desc: 'Demo workflow' },
  { id: 'dashboard', label: 'Executive Dashboard', icon: ShieldAlert, desc: 'Live enterprise KPIs' },
  { id: 'incidents', label: 'Incident Timeline', icon: Activity, desc: 'Incident history' },
  { id: 'lineage', label: 'Graph Explorer', icon: Network, desc: 'DataHub lineage' },
  { id: 'approvals', label: 'Approval Gates', icon: KeyRound, desc: 'Pending approvals' },
  { id: 'memory', label: 'Enterprise Memory', icon: BrainCircuit, desc: 'Knowledge search' },
  { id: 'admin', label: 'Settings', icon: Settings, desc: 'Configuration' },
];

export const AppLayout: React.FC<AppLayoutProps> = ({
  children, activeTab, setActiveTab, healthScore, backendOnline = false,
}) => {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const activeItem = menuItems.find(m => m.id === activeTab);

  const healthColor = healthScore >= 80 ? 'bg-emerald-500' : healthScore >= 60 ? 'bg-amber-500' : 'bg-red-500';
  const healthText = healthScore >= 80 ? 'bg-emerald-950 text-emerald-400 border-emerald-800'
    : healthScore >= 60 ? 'bg-amber-950 text-amber-400 border-amber-800'
    : 'bg-red-950 text-red-400 border-red-800';

  const sidebarContent = (
    <>
      {/* Logo */}
      <div className="px-5 py-5 border-b border-zinc-800/60">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 brand-gradient rounded-lg flex items-center justify-center glow-indigo flex-shrink-0">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-sm tracking-[0.2em] text-white uppercase">PRISM</h1>
            <p className="text-[8px] text-zinc-500 font-mono tracking-wider">AUTONOMOUS INTELLIGENCE</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2.5 py-4 space-y-0.5 overflow-y-auto" role="navigation" aria-label="Main navigation">
        {menuItems.map(({ id, label, icon: Icon, desc }) => {
          const active = activeTab === id;
          return (
            <button key={id} onClick={() => { setActiveTab(id); setSidebarOpen(false); }}
              role="tab" aria-selected={active}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all duration-150 text-left
                ${active ? 'nav-link-active' : 'nav-link-inactive'}`}>
              <Icon className={`h-4 w-4 flex-shrink-0 ${active ? 'text-primary' : ''}`} />
              <div className="flex-1 min-w-0">
                <span className="block truncate">{label}</span>
                <span className="text-[8px] text-zinc-600 font-mono truncate block">{desc}</span>
              </div>
              {active && <span className="h-1.5 w-1.5 rounded-full bg-primary flex-shrink-0" />}
            </button>
          );
        })}
      </nav>

      {/* User */}
      {user && (
        <div className="px-3 py-3 border-t border-zinc-800/60">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="h-7 w-7 rounded-full bg-zinc-800 flex items-center justify-center flex-shrink-0">
              <User className="h-3.5 w-3.5 text-zinc-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-medium text-zinc-300 truncate">{user.full_name || user.username}</p>
              <p className="text-[8px] text-zinc-500 font-mono truncate">{user.email}</p>
            </div>
            <button onClick={logout} className="text-zinc-500 hover:text-red-400 transition-colors p-1" title="Sign out" aria-label="Sign out">
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Status Footer */}
      <div className="px-4 py-4 border-t border-zinc-800/60 bg-zinc-950/30 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[8px] text-zinc-500 uppercase tracking-widest font-mono">Platform Health</span>
          <span className={`text-[8px] px-1.5 py-0.5 rounded border font-mono font-medium ${healthText}`}>{healthScore}%</span>
        </div>
        <div className="h-1 w-full bg-zinc-800 rounded-full overflow-hidden">
          <div className={`h-full transition-all duration-700 rounded-full ${healthColor}`} style={{ width: `${Math.max(healthScore, 5)}%` }} />
        </div>
        <div className="flex items-center justify-between text-[8px] text-zinc-600 font-mono">
          <span>v1.0.0</span>
          <div className={`flex items-center gap-1.5 ${backendOnline ? 'text-emerald-500' : 'text-amber-500'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${backendOnline ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
            <span>{backendOnline ? 'API Online' : 'Connecting...'}</span>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 border-r border-zinc-800/60 bg-[#0c0c0e] flex-col flex-shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile Overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
        )}
      </AnimatePresence>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.aside initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-y-0 left-0 z-50 w-60 border-r border-zinc-800/60 bg-[#0c0c0e] flex flex-col lg:hidden">
            <div className="flex justify-end px-3 pt-3">
              <button onClick={() => setSidebarOpen(false)} className="text-zinc-400 hover:text-white p-1" aria-label="Close sidebar">
                <X className="h-5 w-5" />
              </button>
            </div>
            {sidebarContent}
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-13 border-b border-zinc-800/60 bg-[#0c0c0e]/80 flex items-center justify-between px-4 lg:px-6 flex-shrink-0">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-zinc-400 hover:text-white p-1 -ml-1" aria-label="Open sidebar">
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-zinc-100">{activeItem?.label || 'PRISM'}</h2>
              {activeItem?.desc && <span className="hidden sm:inline text-[10px] text-zinc-600 font-mono">/ {activeItem.desc}</span>}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <NotificationCenter />
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6" role="main">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
