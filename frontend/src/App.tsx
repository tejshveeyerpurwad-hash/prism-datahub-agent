import React, { useState, useEffect, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { CommandCenter } from './components/CommandCenter';
import { IncidentTimeline } from './components/IncidentTimeline';
import { GraphExplorer } from './components/GraphExplorer';
import { ApprovalPanel } from './components/ApprovalPanel';
import { MemorySearch } from './components/MemorySearch';
import { RiskHeatmap } from './components/RiskHeatmap';
import { AdminPanel } from './components/AdminPanel';
import { LoginPage } from './components/LoginPage';
import { ForgotPasswordPage } from './components/ForgotPasswordPage';
import { ResetPasswordPage } from './components/ResetPasswordPage';
import { VerifyEmailPage } from './components/VerifyEmailPage';
import { SessionTimeoutWarning } from './components/SessionTimeoutWarning';
import { useAuth } from './services/AuthContext';
import { api } from './services/api';
import type { Incident, Approval, AuditLog, DashboardSummary, RiskHeatPoint } from './types';
import {
  ShieldCheck, DollarSign, FileCheck,
  Terminal, Loader2, RefreshCw, TrendingDown, Clock,
  Shield, BrainCircuit,
} from 'lucide-react';

const SAMPLE_SUMMARY: DashboardSummary = {
  global_health_score: 95.0,
  active_risk_index: 0.12,
  monthly_saved_dollars: 12450,
  governance_violations: 2,
  data_trust_score: 94.5,
  compliance_score: 97.2,
  mttr_minutes: 14.3,
  predicted_failures_7d: 3,
  total_incidents: 0,
  resolved_incidents: 0,
  failed_incidents: 0,
  investigating_incidents: 0,
  pending_approval_count: 0,
  incident_funnel: { total: 0, resolved: 0, failed: 0, investigating: 0, pending_gatekeeper: 0 },
};

const SAMPLE_HEATMAP: RiskHeatPoint[] = [
  { urn: 'urn:li:dataset:(snowflake,orders)', name: 'db.public.orders', x_failure_risk: 0.85, y_usage_intensity: 0.90, severity_weight: 'CRITICAL', status: 'monitoring', risk_score: 0.72 },
  { urn: 'urn:li:dataset:(snowflake,customers)', name: 'db.public.customers', x_failure_risk: 0.42, y_usage_intensity: 0.65, severity_weight: 'MEDIUM', status: 'healthy', risk_score: 0.28 },
  { urn: 'urn:li:dataset:(postgres,user_logs)', name: 'app.user_logs', x_failure_risk: 0.15, y_usage_intensity: 0.30, severity_weight: 'LOW', status: 'healthy', risk_score: 0.05 },
  { urn: 'urn:li:dataset:(snowflake,revenue)', name: 'analytics.revenue_daily', x_failure_risk: 0.73, y_usage_intensity: 0.88, severity_weight: 'HIGH', status: 'monitoring', risk_score: 0.58 },
  { urn: 'urn:li:dataset:(postgres,inventory)', name: 'db.public.inventory', x_failure_risk: 0.28, y_usage_intensity: 0.45, severity_weight: 'LOW', status: 'healthy', risk_score: 0.08 },
];

const SAMPLE_AUDITS: AuditLog[] = [
  { id: 'a1', incident_id: 'i1', action_taken: 'git_pr', actor: 'agent:safe_execution', details: { status: 'SUCCESS' }, previous_hash: '0'.repeat(16), current_hash: 'a3f9c2e1b4d7f890', created_at: new Date(Date.now() - 1800000).toISOString() },
  { id: 'a2', incident_id: 'i2', action_taken: 'schema_migration', actor: 'agent:safe_execution', details: { status: 'SUCCESS' }, previous_hash: 'a3f9c2e1b4d7f890', current_hash: 'c8e2a1f3d5b79210', created_at: new Date(Date.now() - 3600000).toISOString() },
  { id: 'a3', incident_id: 'i3', action_taken: 'rollback', actor: 'agent:gatekeeper', details: { status: 'SUCCESS', reason: 'Schema conflict detected' }, previous_hash: 'c8e2a1f3d5b79210', current_hash: 'f4d6b8a0c3e29174', created_at: new Date(Date.now() - 7200000).toISOString() },
];

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><LoginPage /></PublicRoute>} />
        <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
        <Route path="/reset-password" element={<PublicRoute><ResetPasswordPage /></PublicRoute>} />
        <Route path="/verify-email" element={<PublicRoute><VerifyEmailPage /></PublicRoute>} />
        <Route path="/*" element={<ProtectedRoutes />} />
      </Routes>
    </BrowserRouter>
  );
};

const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="h-screen w-screen bg-[#09090b] flex flex-col items-center justify-center space-y-4">
        <div className="h-12 w-12 brand-gradient rounded-xl flex items-center justify-center glow-indigo">
          <Loader2 className="h-6 w-6 text-white animate-spin" />
        </div>
        <span className="text-xs text-zinc-400 font-mono">Loading PRISM...</span>
      </div>
    );
  }
  if (isAuthenticated) return <Navigate to="/" replace />;
  return <>{children}</>;
};

const ProtectedRoutes: React.FC = () => {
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
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return (
    <>
      <AuthenticatedApp />
      <SessionTimeoutWarning />
    </>
  );
};

const AuthenticatedApp: React.FC = () => {
  const [activeTab, setActiveTab] = useState('command-center');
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
      setIncidents(incData.data);
      setApprovals(apprData.data);
      setBackendOnline(true);

      Promise.all([
        api.getAudits().then(r => setAudits(r.data)).catch(() => {}),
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
    } catch {
      // error handled by api client
    } finally {
      setTriggering(false);
    }
  };

  const handleDecideApproval = async (id: string, status: 'approved' | 'rejected', comments: string) => {
    setProcessingApproval(true);
    try {
      await api.decideApproval(id, status, comments);
      await loadData();
    } catch {
      // error handled by api client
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
      {activeTab === 'command-center' && (
        <CommandCenter />
      )}
      {activeTab === 'dashboard' && (
        <DashboardView
          summary={summary}
          heatmapData={heatmapData}
          audits={audits}
          incidents={incidents}
          onRefresh={loadData}
          lastRefresh={lastRefresh}
          backendOnline={backendOnline}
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
  backendOnline: boolean;
}

const DashboardView: React.FC<DashboardViewProps> = ({ summary, heatmapData, audits, incidents, onRefresh, lastRefresh, backendOnline }) => {
  const kpiCards = [
    {
      label: 'Platform Health',
      value: `${summary.global_health_score}%`,
      subtitle: 'Overall data platform health',
      icon: ShieldCheck,
      color: summary.global_health_score >= 80 ? 'emerald' : summary.global_health_score >= 60 ? 'amber' : 'red',
      tooltip: 'Composite score based on resolution rate, anomaly coverage, and data freshness',
    },
    {
      label: 'MTTR',
      value: `${summary.mttr_minutes}m`,
      subtitle: 'Mean time to resolve',
      icon: Clock,
      color: summary.mttr_minutes <= 15 ? 'emerald' : summary.mttr_minutes <= 30 ? 'amber' : 'red',
      tooltip: 'Average time from incident detection to autonomous resolution',
    },
    {
      label: 'Data Trust Score',
      value: `${summary.data_trust_score}%`,
      subtitle: 'Data quality & freshness',
      icon: Shield,
      color: summary.data_trust_score >= 90 ? 'emerald' : summary.data_trust_score >= 75 ? 'amber' : 'red',
      tooltip: 'Combined score of resolution rate, anomaly detection coverage, and data freshness',
    },
    {
      label: 'Cost Savings',
      value: `$${summary.monthly_saved_dollars.toLocaleString()}`,
      subtitle: 'Automated remediation savings',
      icon: DollarSign,
      color: 'indigo',
      tooltip: 'Estimated monthly savings from automated incident resolution (avg $450/incident)',
    },
    {
      label: 'Compliance',
      value: `${summary.compliance_score}%`,
      subtitle: 'Governance & compliance score',
      icon: FileCheck,
      color: summary.compliance_score >= 90 ? 'emerald' : summary.compliance_score >= 75 ? 'amber' : 'red',
      tooltip: 'Compliance posture based on PII violations, failed incidents, and governance coverage',
    },
    {
      label: 'Predicted Failures',
      value: `${summary.predicted_failures_7d}`,
      subtitle: 'Forecast next 7 days',
      icon: TrendingDown,
      color: summary.predicted_failures_7d <= 3 ? 'emerald' : summary.predicted_failures_7d <= 7 ? 'amber' : 'red',
      tooltip: 'AI-predicted number of incidents in the next 7 days based on historical patterns',
    },
  ];

  const colorMap: Record<string, string> = {
    emerald: 'bg-emerald-950/60 border-emerald-800/60 text-emerald-400',
    amber: 'bg-amber-950/60 border-amber-800/60 text-amber-400',
    red: 'bg-red-950/60 border-red-800/60 text-red-400',
    indigo: 'bg-indigo-950/60 border-indigo-800/60 text-indigo-400',
  };

  const activeIncidents = incidents.filter(i => !['success', 'resolved', 'skipped'].includes(i.status)).length;
  const empty = incidents.length === 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-zinc-100">Executive Intelligence</h1>
          <p className="text-[10px] text-zinc-500 mt-0.5 font-mono">
            Last refreshed: {lastRefresh.toLocaleTimeString()} &middot; {backendOnline ? 'Live' : 'Connecting...'}
          </p>
        </div>
        <button
          onClick={onRefresh}
          className="flex items-center space-x-1.5 text-xs text-zinc-400 hover:text-zinc-200 bg-zinc-900 border border-zinc-800 px-3 py-2 rounded-lg transition-colors"
          aria-label="Refresh dashboard data"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Executive KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const cls = colorMap[card.color] || colorMap.indigo;
          return (
            <div
              key={card.label}
              className="glass-panel p-4 rounded-xl hover:bg-zinc-800/40 transition-colors group cursor-default"
              title={card.tooltip}
            >
              <div className="flex items-center space-x-3 mb-3">
                <div className={`h-8 w-8 border rounded-lg flex items-center justify-center flex-shrink-0 ${cls}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-[9px] text-zinc-500 uppercase tracking-wider block truncate">{card.label}</span>
                  <span className="text-lg font-bold font-mono text-zinc-100 leading-tight">{card.value}</span>
                </div>
              </div>
              <p className="text-[9px] text-zinc-600 font-mono truncate">{card.subtitle}</p>
            </div>
          );
        })}
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Risk Heatmap */}
        <div className="lg:col-span-2">
          <RiskHeatmap data={heatmapData} />
        </div>

        {/* Incident Pipeline & Stats */}
        <div className="glass-panel p-5 rounded-xl">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-5">Incident Pipeline</h3>

          {empty ? (
            <div className="text-center py-8">
              <BrainCircuit className="h-8 w-8 text-zinc-700 mx-auto mb-3" />
              <p className="text-xs text-zinc-500 font-medium mb-1">No incidents yet</p>
              <p className="text-[10px] text-zinc-600 font-mono leading-relaxed">
                PRISM is monitoring your DataHub assets. Incidents will appear here when anomalies are detected.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {[
                { label: 'Total Scans', val: summary.incident_funnel.total, color: 'text-zinc-300' },
                { label: 'Resolved Autonomously', val: summary.incident_funnel.resolved, color: 'text-emerald-400' },
                { label: 'Investigating', val: summary.incident_funnel.investigating, color: 'text-blue-400' },
                { label: 'Failed', val: summary.incident_funnel.failed, color: 'text-red-400' },
                { label: 'Pending Gatekeeper', val: summary.incident_funnel.pending_gatekeeper, color: 'text-amber-400' },
                { label: 'Active Incidents', val: activeIncidents, color: activeIncidents > 0 ? 'text-red-400' : 'text-emerald-400' },
              ].map(row => (
                <div key={row.label} className="flex justify-between items-center text-xs">
                  <span className="text-zinc-500">{row.label}</span>
                  <span className={`font-mono font-semibold ${row.color}`}>{row.val}</span>
                </div>
              ))}
            </div>
          )}

          {/* Resolution Rate Bar */}
          <div className="mt-5 pt-4 border-t border-zinc-800">
            <div className="flex justify-between items-center mb-2">
              <span className="text-[9px] text-zinc-500 uppercase tracking-wider">Resolution Rate</span>
              <span className="text-[11px] font-mono text-emerald-400 font-semibold">
                {summary.incident_funnel.total > 0
                  ? Math.round(summary.incident_funnel.resolved / summary.incident_funnel.total * 100)
                  : 100}%
              </span>
            </div>
            <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-700"
                style={{
                  width: `${summary.incident_funnel.total > 0
                    ? Math.round(summary.incident_funnel.resolved / summary.incident_funnel.total * 100)
                    : 100}%`,
                }}
              />
            </div>
          </div>

          {/* Intelligence Summary */}
          <div className="mt-5 pt-4 border-t border-zinc-800 text-[10px] text-zinc-600 font-mono leading-relaxed space-y-2">
            <p>
              <span className="text-zinc-500">MTTR:</span>{' '}
              <span className="text-zinc-300">{summary.mttr_minutes}m</span> average resolution time
            </p>
            <p>
              <span className="text-zinc-500">Data Trust:</span>{' '}
              <span className="text-zinc-300">{summary.data_trust_score}%</span> score
            </p>
            <p className="text-zinc-700 pt-1">
              PRISM monitors DataHub schemas, lineage graphs, and data drift across Snowflake, dbt, Postgres, and Tableau assets.
            </p>
          </div>
        </div>
      </div>

      {/* Audit Ledger */}
      <div className="glass-panel rounded-xl overflow-hidden">
        <div className="p-4 border-b border-zinc-800/60 bg-zinc-900/30 flex items-center space-x-2">
          <Terminal className="h-4 w-4 text-primary" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Cryptographic Repair Ledger</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs" role="table" aria-label="Audit log entries">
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
