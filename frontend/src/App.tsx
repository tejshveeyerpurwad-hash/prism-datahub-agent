import React, { useState, useEffect, useCallback } from 'react';
import { AppLayout } from './components/AppLayout';
import { IncidentTimeline } from './components/IncidentTimeline';
import { GraphExplorer } from './components/GraphExplorer';
import { ApprovalPanel } from './components/ApprovalPanel';
import { MemorySearch } from './components/MemorySearch';
import { RiskHeatmap } from './components/RiskHeatmap';
import { AdminPanel } from './components/AdminPanel';
import { LoginPage } from './components/LoginPage';
import { useAuth } from './services/AuthContext';
import { api } from './services/api';
import type {
  Incident,
  Approval,
  AuditLog,
  DashboardSummary,
  RiskHeatPoint,
} from './types';
import {
  ShieldCheck,
  DollarSign,
  FileCheck,
  AlertTriangle,
  Terminal,
  Loader2,
  RefreshCw,
} from 'lucide-react';

const SAMPLE_SUMMARY: DashboardSummary = {
  global_health_score: 72,
  active_risk_index: 0.43,
  monthly_saved_dollars: 1340,
  governance_violations: 3,
  incident_funnel: { total: 12, resolved: 8, pending_gatekeeper: 2 },
};

const SAMPLE_HEATMAP: RiskHeatPoint[] = [
  { urn: 'urn:li:dataset:orders', name: 'db.public.orders', x_failure_risk: 0.85, y_usage_intensity: 0.9, severity_weight: 'CRITICAL' },
  { urn: 'urn:li:dataset:customers', name: 'db.public.customers', x_failure_risk: 0.42, y_usage_intensity: 0.65, severity_weight: 'MEDIUM' },
  { urn: 'urn:li:dataset:user_logs', name: 'app.user_logs', x_failure_risk: 0.15, y_usage_intensity: 0.3, severity_weight: 'LOW' },
  { urn: 'urn:li:dataset:revenue', name: 'analytics.revenue_daily', x_failure_risk: 0.73, y_usage_intensity: 0.88, severity_weight: 'HIGH' },
  { urn: 'urn:li:dataset:inventory', name: 'db.public.inventory', x_failure_risk: 0.28, y_usage_intensity: 0.45, severity_weight: 'LOW' },
];

const SAMPLE_AUDITS: AuditLog[] = [
  { id: 'a1', incident_id: 'i1', action_taken: 'git_pr', actor: 'agent:safe_execution', details: { status: 'SUCCESS' }, previous_hash: '0'.repeat(16), current_hash: 'a3f9c2e1b4d7f890', created_at: new Date().toISOString() },
  { id: 'a2', incident_id: 'i2', action_taken: 'schema_migration', actor: 'agent:safe_execution', details: { status: 'SUCCESS' }, previous_hash: 'a3f9c2e1b4d7f890', current_hash: 'c8e2a1f3d5b79210', created_at: new Date(Date.now() - 3600000).toISOString() },
];

export const App: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="h-screen w-screen bg-[#09090b] flex flex-col items-center justify-center space-y-4">
        <div className="relative">
          <div className="h-12 w-12 brand-gradient rounded-xl flex items-center justify-center glow-indigo">
            <span className="text-white font-bold text-xl">P</span>
          </div>
          <div className="absolute -inset-1 brand-gradient rounded-xl opacity-20 animate-pulse" />
        </div>
        <Loader2 className="h-6 w-6 text-primary animate-spin" />
        <span className="text-xs text-zinc-400 font-mono">Initializing PRISM Intelligence Platform...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return <AuthenticatedApp />;
};

const AuthenticatedApp: React.FC = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [audits, setAudits] = useState<AuditLog[]>(SAMPLE_AUDITS);
  const [summary, setSummary] = useState<DashboardSummary>(SAMPLE_SUMMARY);
  const [heatmapData, setHeatmapData] = useState<RiskHeatPoint[]>(SAMPLE_HEATMAP);

  const [loading, setLoading] = useState(true);
  const [backendOnline, setBackendOnline] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [processingApproval, setProcessingApproval] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(new Date());

  const loadData = useCallback(async () => {
    try {
      const [incData, apprData] = await Promise.all([
        api.listIncidents(),
        api.listApprovals(),
      ]);
      setIncidents(incData);
      setApprovals(apprData);
      setBackendOnline(true);

      Promise.all([
        api.getAudits().then(setAudits).catch(() => {}),
        api.getDashboardSummary().then(setSummary).catch(() => {}),
        api.getRiskHeatmap().then(setHeatmapData).catch(() => {}),
      ]);

      setLastRefresh(new Date());
    } catch {
      setBackendOnline(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const iv = setInterval(loadData, 10000);
    return () => clearInterval(iv);
  }, [loadData]);

  const handleTriggerScan = async (urn: string) => {
    setTriggering(true);
    try {
      await api.triggerIncident(urn);
      setTimeout(() => loadData(), 2000);
    } catch (e) {
      console.error(e);
    } finally {
      setTriggering(false);
    }
  };

  const handleDecideApproval = async (id: string, status: 'approved' | 'rejected', comments: string) => {
    setProcessingApproval(true);
    try {
      await api.decideApproval(id, status, comments);
      await loadData();
    } catch (e) {
      console.error(e);
    } finally {
      setProcessingApproval(false);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-screen bg-[#09090b] flex flex-col items-center justify-center space-y-4">
        <Loader2 className="h-6 w-6 text-primary animate-spin" />
        <span className="text-xs text-zinc-400 font-mono">Loading PRISM Dashboard...</span>
      </div>
    );
  }

  return (
    <AppLayout
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      healthScore={summary.global_health_score}
      backendOnline={backendOnline}
    >
      {activeTab === 'dashboard' && (
        <DashboardView
          summary={summary}
          heatmapData={heatmapData}
          audits={audits}
          incidents={incidents}
          onRefresh={loadData}
          lastRefresh={lastRefresh}
        />
      )}
      {activeTab === 'incidents' && (
        <IncidentTimeline
          incidents={incidents}
          onTriggerScan={handleTriggerScan}
          isTriggering={triggering}
        />
      )}
      {activeTab === 'lineage' && <GraphExplorer />}
      {activeTab === 'approvals' && (
        <ApprovalPanel
          approvals={approvals}
          onDecideApproval={handleDecideApproval}
          isProcessing={processingApproval}
        />
      )}
      {activeTab === 'memory' && <MemorySearch />}
      {activeTab === 'admin' && <AdminPanel />}
    </AppLayout>
  );
};

interface DashboardViewProps {
  summary: DashboardSummary;
  heatmapData: RiskHeatPoint[];
  audits: AuditLog[];
  incidents: Incident[];
  onRefresh: () => void;
  lastRefresh: Date;
}

const DashboardView: React.FC<DashboardViewProps> = ({
  summary, heatmapData, audits, incidents, onRefresh, lastRefresh
}) => {
  const statCards = [
    {
      label: 'Platform Health',
      value: `${summary.global_health_score}%`,
      icon: ShieldCheck,
      color: summary.global_health_score >= 80 ? 'emerald' : summary.global_health_score >= 60 ? 'amber' : 'red',
    },
    {
      label: 'Monthly Cost Savings',
      value: `$${summary.monthly_saved_dollars.toLocaleString()}`,
      icon: DollarSign,
      color: 'indigo',
    },
    {
      label: 'Governance Violations',
      value: `${summary.governance_violations} Active`,
      icon: FileCheck,
      color: summary.governance_violations > 0 ? 'red' : 'emerald',
    },
    {
      label: 'Risk Index',
      value: `${Math.round(summary.active_risk_index * 100)}%`,
      icon: AlertTriangle,
      color: summary.active_risk_index >= 0.5 ? 'red' : summary.active_risk_index >= 0.3 ? 'amber' : 'emerald',
    },
  ];

  const colorMap: Record<string, string> = {
    emerald: 'bg-emerald-950/60 border-emerald-800/60 text-emerald-400',
    amber: 'bg-amber-950/60 border-amber-800/60 text-amber-400',
    red: 'bg-red-950/60 border-red-800/60 text-red-400',
    indigo: 'bg-indigo-950/60 border-indigo-800/60 text-indigo-400',
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-zinc-100">Executive Intelligence</h1>
          <p className="text-xs text-zinc-500 mt-0.5 font-mono">
            Last refreshed: {lastRefresh.toLocaleTimeString()}
          </p>
        </div>
        <button
          onClick={onRefresh}
          className="flex items-center space-x-1.5 text-xs text-zinc-400 hover:text-zinc-200 bg-zinc-900 border border-zinc-800 px-3 py-2 rounded-lg transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map((card) => {
          const Icon = card.icon;
          const cls = colorMap[card.color] || colorMap.indigo;
          return (
            <div key={card.label} className="glass-panel p-5 rounded-xl flex items-center space-x-4">
              <div className={`h-11 w-11 border rounded-lg flex items-center justify-center flex-shrink-0 ${cls}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">{card.label}</span>
                <span className="text-xl font-bold font-mono text-zinc-100 leading-tight">{card.value}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <RiskHeatmap data={heatmapData} />
        </div>
        <div className="glass-panel p-5 rounded-xl">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-5">Incident Pipeline</h3>
          <div className="space-y-4">
            {[
              { label: 'Total Scans', val: summary.incident_funnel.total, color: 'text-zinc-300' },
              { label: 'Resolved Autonomously', val: summary.incident_funnel.resolved, color: 'text-emerald-400' },
              { label: 'Pending Gatekeeper', val: summary.incident_funnel.pending_gatekeeper, color: 'text-amber-400' },
              { label: 'Active Incidents', val: incidents.filter(i => !['success', 'resolved', 'skipped'].includes(i.status)).length, color: 'text-red-400' },
            ].map(row => (
              <div key={row.label} className="flex justify-between items-center text-xs">
                <span className="text-zinc-500">{row.label}</span>
                <span className={`font-mono font-semibold ${row.color}`}>{row.val}</span>
              </div>
            ))}
          </div>
          <div className="mt-6 pt-4 border-t border-zinc-800 text-[10px] text-zinc-600 font-mono leading-relaxed">
            PRISM observes DataHub schemas, lineage graphs, and data drift across Snowflake, dbt, Postgres, and Tableau assets.
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-xl overflow-hidden">
        <div className="p-4 border-b border-zinc-800/60 bg-zinc-900/30 flex items-center space-x-2">
          <Terminal className="h-4 w-4 text-primary" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Cryptographic Repair Ledger</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-800/60 bg-zinc-900/20">
                {['Action', 'Incident', 'Actor', 'Prev. Hash', 'Curr. Hash', 'Timestamp'].map(h => (
                  <th key={h} className="p-4 text-[9px] text-zinc-500 uppercase tracking-wider font-mono">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/40">
              {audits.length === 0 ? (
                <tr><td colSpan={6} className="p-8 text-center text-zinc-600 text-xs">No audit records yet.</td></tr>
              ) : (
                audits.map(log => (
                  <tr key={log.id} className="hover:bg-zinc-900/10 font-mono text-[11px]">
                    <td className="p-4 text-zinc-200 font-semibold">{log.action_taken}</td>
                    <td className="p-4 text-zinc-500">{log.incident_id?.slice(0, 8) ?? 'N/A'}&hellip;</td>
                    <td className="p-4 text-zinc-400">{log.actor}</td>
                    <td className="p-4 text-zinc-600" title={log.previous_hash ?? ''}>{(log.previous_hash ?? '').slice(0, 16)}&hellip;</td>
                    <td className="p-4 text-primary" title={log.current_hash}>{log.current_hash.slice(0, 16)}&hellip;</td>
                    <td className="p-4 text-right text-zinc-500">{new Date(log.created_at).toLocaleTimeString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default App;
