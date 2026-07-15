import React, { useState, useEffect, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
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
  ShieldCheck, DollarSign, FileCheck, Terminal, Loader2, RefreshCw, TrendingDown, Clock,
  Shield, BrainCircuit, Database, AlertTriangle, Activity,
} from 'lucide-react';

const DEFAULT_SUMMARY: DashboardSummary = {
  global_health_score: 0, active_risk_index: 0, monthly_saved_dollars: 0,
  governance_violations: 0, data_trust_score: 0, compliance_score: 0,
  mttr_minutes: 0, trailing_incidents_7d: 0, total_incidents: 0, resolved_incidents: 0,
  failed_incidents: 0, investigating_incidents: 0, pending_approval_count: 0,
  incident_funnel: { total: 0, resolved: 0, failed: 0, investigating: 0, pending_gatekeeper: 0 },
};

export const App: React.FC = () => (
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

const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <LoadingScreen message="Loading PRISM..." />;
  if (isAuthenticated) return <Navigate to="/" replace />;
  return <>{children}</>;
};

const ProtectedRoutes: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <LoadingScreen message="Initializing PRISM Intelligence Platform..." />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <><AuthenticatedApp /><SessionTimeoutWarning /></>;
};

const LoadingScreen: React.FC<{ message: string }> = ({ message }) => (
  <div className="h-screen w-screen bg-background flex flex-col items-center justify-center gap-5">
    <div className="relative">
      <div className="h-14 w-14 brand-gradient rounded-xl flex items-center justify-center glow-indigo-strong">
        <Loader2 className="h-6 w-6 text-white animate-spin" />
      </div>
    </div>
    <div className="text-center">
      <p className="text-sm font-semibold text-zinc-200 tracking-widest uppercase">PRISM</p>
      <p className="text-[10px] text-zinc-500 font-mono mt-1">{message}</p>
    </div>
  </div>
);

const Container: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className={className}>
    {children}
  </motion.div>
);

// ─── KPI CARD ──────────────────────────────────────────────────────────────
const KpiCard: React.FC<{
  label: string; value: string | number; subtitle: string; icon: React.FC<{ className?: string }>;
  color: string; tooltip: string; trend?: 'up' | 'down' | 'neutral';
}> = ({ label, value, subtitle, icon: Icon, color, tooltip, trend }) => {
  const colorClasses: Record<string, string> = {
    emerald: 'bg-emerald-950/60 border-emerald-800/60 text-emerald-400',
    amber: 'bg-amber-950/60 border-amber-800/60 text-amber-400',
    red: 'bg-red-950/60 border-red-800/60 text-red-400',
    indigo: 'bg-indigo-950/60 border-indigo-800/60 text-indigo-400',
    blue: 'bg-blue-950/60 border-blue-800/60 text-blue-400',
  };
  const cls = colorClasses[color] || colorClasses.indigo;
  const numVal = typeof value === 'string' ? parseFloat(value.replace(/[$,%]/g, '')) : value;

  return (
    <motion.div whileHover={{ y: -2 }} className="glass-card p-4 rounded-xl cursor-default group" title={tooltip}>
      <div className="flex items-start justify-between mb-2">
        <div className={`h-8 w-8 border rounded-lg flex items-center justify-center flex-shrink-0 ${cls}`}>
          <Icon className="h-4 w-4" />
        </div>
        {trend && (
          <span className={`text-[9px] font-mono ${trend === 'up' ? 'text-emerald-500' : trend === 'down' ? 'text-red-500' : 'text-zinc-500'}`}>
            {trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→'}
          </span>
        )}
      </div>
      <div className="space-y-0.5">
        <span className="kpi-label">{label}</span>
        <motion.span key={String(numVal)} className="kpi-value"
          initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 100, damping: 15 }}
        >{value}</motion.span>
        <p className="text-[9px] text-zinc-600 font-mono truncate">{subtitle}</p>
      </div>
    </motion.div>
  );
};

// ─── AUTHENTICATED APP ─────────────────────────────────────────────────────
const AuthenticatedApp: React.FC = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [audits, setAudits] = useState<AuditLog[]>([]);
  const [summary, setSummary] = useState<DashboardSummary>(DEFAULT_SUMMARY);
  const [heatmapData, setHeatmapData] = useState<RiskHeatPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [backendOnline, setBackendOnline] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [processingApproval, setProcessingApproval] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [incData, apprData, auditData, summaryData, heatData] = await Promise.all([
        api.listIncidents(),
        api.listApprovals(),
        api.getAudits().catch(() => ({ total: 0, limit: 25, offset: 0, data: [] as AuditLog[] })),
        api.getDashboardSummary().catch(() => DEFAULT_SUMMARY),
        api.getRiskHeatmap().catch(() => [] as RiskHeatPoint[]),
      ]);
      setIncidents(incData.data);
      setApprovals(apprData.data);
      setAudits(auditData.data);
      setSummary(summaryData);
      setHeatmapData(heatData);
      setBackendOnline(true);
      setErrorMessage(null);
      setLastRefresh(new Date());
    } catch (e) {
      console.error('Dashboard data load failed:', e);
      setBackendOnline(false);
      setErrorMessage('Failed to load dashboard data. Retrying...');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); const iv = setInterval(loadData, 15000); return () => clearInterval(iv); }, [loadData]);

  const handleTriggerScan = async (urn: string) => {
    setTriggering(true); setErrorMessage(null);
    try { await api.triggerIncident(urn); setTimeout(() => loadData(), 2000); }
    catch (e) { console.error('Trigger scan failed:', e); setErrorMessage('Failed to trigger scan.'); }
    finally { setTriggering(false); }
  };

  const handleDecideApproval = async (id: string, status: 'approved' | 'rejected', comments: string) => {
    setProcessingApproval(true); setErrorMessage(null);
    try { await api.decideApproval(id, status, comments); await loadData(); }
    catch (e) { console.error('Approval failed:', e); setErrorMessage('Failed to process approval.'); }
    finally { setProcessingApproval(false); }
  };

  if (loading) return <LoadingScreen message="Loading PRISM Dashboard..." />;

  return (
    <AppLayout activeTab={activeTab} setActiveTab={setActiveTab}
      healthScore={summary.global_health_score} backendOnline={backendOnline}>

      {/* Error Banner */}
      <AnimatePresence>
        {errorMessage && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-red-950/90 border border-red-800/60 text-red-300 text-xs px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 backdrop-blur-sm" role="alert">
            <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
            <span>{errorMessage}</span>
            <button onClick={() => setErrorMessage(null)} className="text-red-400 hover:text-red-200 ml-1" aria-label="Dismiss">&times;</button>
          </motion.div>
        )}
      </AnimatePresence>

      {activeTab === 'command-center' && <Container><CommandCenter /></Container>}
      {activeTab === 'dashboard' && (
        <Container>
          <DashboardView summary={summary} heatmapData={heatmapData} audits={audits} incidents={incidents}
            onRefresh={loadData} lastRefresh={lastRefresh} backendOnline={backendOnline} />
        </Container>
      )}
      {activeTab === 'incidents' && (
        <Container>
          <IncidentTimeline incidents={incidents} onTriggerScan={handleTriggerScan} isTriggering={triggering} />
        </Container>
      )}
      {activeTab === 'lineage' && <Container><GraphExplorer /></Container>}
      {activeTab === 'approvals' && (
        <Container>
          <ApprovalPanel approvals={approvals} onDecideApproval={handleDecideApproval} isProcessing={processingApproval} />
        </Container>
      )}
      {activeTab === 'memory' && <Container><MemorySearch /></Container>}
      {activeTab === 'admin' && <Container><AdminPanel /></Container>}
    </AppLayout>
  );
};

// ─── DASHBOARD VIEW ────────────────────────────────────────────────────────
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
  const activeIncidents = incidents.filter(i => !['success', 'resolved', 'skipped'].includes(i.status)).length;

  const trend_up = 'up' as const;
  const trend_down = 'down' as const;
  const trend_neutral = 'neutral' as const;
  const kpiCards = [
    { label: 'Platform Health', value: `${summary.global_health_score}%`, subtitle: 'Overall platform health', icon: ShieldCheck,
      color: summary.global_health_score >= 80 ? 'emerald' : summary.global_health_score >= 60 ? 'amber' : 'red',
      tooltip: 'Composite resolution rate score', trend: summary.global_health_score >= 50 ? trend_up : trend_down },
    { label: 'MTTR', value: `${summary.mttr_minutes}m`, subtitle: 'Mean time to resolve', icon: Clock,
      color: summary.mttr_minutes <= 15 ? 'emerald' : summary.mttr_minutes <= 30 ? 'amber' : 'red',
      tooltip: 'Average autonomous resolution time', trend: summary.mttr_minutes <= 15 ? trend_up : trend_down },
    { label: 'Data Trust', value: `${summary.data_trust_score}%`, subtitle: 'Data quality & freshness', icon: Shield,
      color: summary.data_trust_score >= 90 ? 'emerald' : summary.data_trust_score >= 75 ? 'amber' : 'red',
      tooltip: 'Resolution-based data quality score', trend: trend_neutral },
    { label: 'Cost Savings', value: `$${summary.monthly_saved_dollars.toLocaleString()}`, subtitle: 'Automated remediation', icon: DollarSign,
      color: 'indigo', tooltip: 'Estimated savings from automated resolution', trend: summary.monthly_saved_dollars > 0 ? trend_up : trend_neutral },
    { label: 'Compliance', value: `${summary.compliance_score}%`, subtitle: 'Governance score', icon: FileCheck,
      color: summary.compliance_score >= 90 ? 'emerald' : summary.compliance_score >= 75 ? 'amber' : 'red',
      tooltip: 'Compliance posture from PII/gov checks', trend: summary.compliance_score >= 90 ? trend_up : trend_down },
    { label: '7-Day Incidents', value: `${summary.trailing_incidents_7d}`, subtitle: 'Trailing 7-day count', icon: TrendingDown,
      color: summary.trailing_incidents_7d <= 3 ? 'emerald' : summary.trailing_incidents_7d <= 7 ? 'amber' : 'red',
      tooltip: 'Incidents in the last 7 days', trend: summary.trailing_incidents_7d <= 3 ? trend_up : trend_down },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-zinc-100">Enterprise Command Center</h1>
          <p className="text-[9px] text-zinc-500 font-mono mt-1 flex items-center gap-2">
            <span>Last refreshed: {lastRefresh.toLocaleTimeString()}</span>
            <span className={`inline-flex items-center gap-1 ${backendOnline ? 'text-emerald-500' : 'text-amber-500'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${backendOnline ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
              {backendOnline ? 'Live' : 'Reconnecting'}
            </span>
          </p>
        </div>
        <motion.button onClick={onRefresh} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
          className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 bg-zinc-900 border border-zinc-800 px-3 py-2 rounded-lg transition-colors"
          aria-label="Refresh">
          <RefreshCw className="h-3.5 w-3.5" /><span>Refresh</span>
        </motion.button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {kpiCards.map(card => <KpiCard key={card.label} {...card} />)}
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Risk Heatmap */}
        <div className="lg:col-span-2">
          <RiskHeatmap data={heatmapData} />
        </div>

        {/* Incident Pipeline */}
        <div className="glass-panel p-5 rounded-xl">
          <h3 className="section-header"><Activity className="h-3.5 w-3.5" />Incident Pipeline</h3>
          {incidents.length === 0 ? (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-8">
              <BrainCircuit className="h-8 w-8 text-zinc-700 mx-auto mb-3" />
              <p className="text-xs text-zinc-500 font-medium mb-1">No incidents yet</p>
              <p className="text-[10px] text-zinc-600 font-mono leading-relaxed max-w-[200px] mx-auto">
                PRISM is monitoring your DataHub assets. Anomalies trigger autonomous incident workflows.
              </p>
            </motion.div>
          ) : (
            <div className="space-y-2.5">
              {[
                { label: 'Total Scans', val: summary.incident_funnel.total, color: 'text-zinc-300' },
                { label: 'Resolved', val: summary.incident_funnel.resolved, color: 'text-emerald-400' },
                { label: 'Investigating', val: summary.incident_funnel.investigating, color: 'text-blue-400' },
                { label: 'Failed', val: summary.incident_funnel.failed, color: 'text-red-400' },
                { label: 'Pending Gatekeeper', val: summary.incident_funnel.pending_gatekeeper, color: 'text-amber-400' },
                { label: 'Active Incidents', val: activeIncidents, color: activeIncidents > 0 ? 'text-red-400' : 'text-emerald-400' },
              ].map(row => (
                <div key={row.label} className="flex justify-between items-center text-xs">
                  <span className="text-zinc-500">{row.label}</span>
                  <motion.span key={row.val} className={`font-mono font-semibold ${row.color}`}
                    initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}>
                    {row.val}
                  </motion.span>
                </div>
              ))}
            </div>
          )}

          {/* Resolution Rate Bar */}
          <div className="mt-4 pt-4 border-t border-zinc-800/60">
            <div className="flex justify-between items-center mb-2">
              <span className="text-[9px] text-zinc-500 uppercase tracking-wider font-mono">Resolution Rate</span>
              <span className="text-[11px] font-mono text-emerald-400 font-semibold">
                {summary.incident_funnel.total > 0
                  ? Math.round(summary.incident_funnel.resolved / summary.incident_funnel.total * 100)
                  : 100}%
              </span>
            </div>
            <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
              <motion.div className="h-full bg-emerald-500 rounded-full"
                initial={{ width: 0 }} animate={{ width: `${summary.incident_funnel.total > 0
                  ? Math.round(summary.incident_funnel.resolved / summary.incident_funnel.total * 100)
                  : 100}%` }}
                transition={{ duration: 1, ease: 'easeOut' }} />
            </div>
          </div>

          {/* DataHub Info */}
          <div className="mt-4 pt-4 border-t border-zinc-800/60 text-[10px] text-zinc-600 font-mono leading-relaxed space-y-2">
            <p className="flex items-center gap-1.5">
              <Database className="h-3 w-3 text-datahub-accent" />
              <span>Powered by <span className="text-zinc-400 font-semibold">DataHub</span></span>
            </p>
            <p><span className="text-zinc-500">MTTR:</span> <span className="text-zinc-300">{summary.mttr_minutes}m</span> average</p>
            <p><span className="text-zinc-500">Data Trust:</span> <span className="text-zinc-300">{summary.data_trust_score}%</span></p>
          </div>
        </div>
      </div>

      {/* Audit Ledger */}
      <div className="glass-panel rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-800/60 bg-zinc-900/30 flex items-center gap-2.5">
          <Terminal className="h-4 w-4 text-primary" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Cryptographic Audit Ledger</h3>
          <span className="text-[9px] text-zinc-600 font-mono ml-auto">{audits.length} entries</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs" role="table" aria-label="Audit log entries">
            <thead>
              <tr className="border-b border-zinc-800/60 bg-zinc-900/20">
                {['Action', 'Incident', 'Actor', 'Prev. Hash', 'Curr. Hash', 'Timestamp'].map(h => (
                  <th key={h} className="px-5 py-3 text-[9px] text-zinc-500 uppercase tracking-wider font-mono font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/40">
              {audits.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-zinc-600 text-xs">No audit records yet.</td></tr>
              ) : (
                audits.slice(0, 10).map((log, i) => (
                  <motion.tr key={log.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }}
                    className="hover:bg-zinc-900/10 font-mono text-[11px]">
                    <td className="px-5 py-3 text-zinc-200 font-semibold">{log.action_taken}</td>
                    <td className="px-5 py-3 text-zinc-500">{log.incident_id?.slice(0, 8) ?? 'N/A'}&hellip;</td>
                    <td className="px-5 py-3 text-zinc-400">{log.actor}</td>
                    <td className="px-5 py-3 text-zinc-600" title={log.previous_hash ?? ''}>{(log.previous_hash ?? '').slice(0, 16)}&hellip;</td>
                    <td className="px-5 py-3 text-primary" title={log.current_hash}>{log.current_hash.slice(0, 16)}&hellip;</td>
                    <td className="px-5 py-3 text-right text-zinc-500">{new Date(log.created_at).toLocaleTimeString()}</td>
                  </motion.tr>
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
