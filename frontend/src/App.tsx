import React, { useState, useEffect } from 'react';
import { AppLayout } from './components/AppLayout';
import { IncidentTimeline } from './components/IncidentTimeline';
import { GraphExplorer } from './components/GraphExplorer';
import { ApprovalPanel } from './components/ApprovalPanel';
import { MemorySearch } from './components/MemorySearch';
import { RiskHeatmap } from './components/RiskHeatmap';
import { api } from './services/api';
import { Incident, Approval, AuditLog, DashboardSummary, RiskHeatPoint } from './types';
import { 
  ShieldCheck, 
  DollarSign, 
  FileCheck, 
  HelpCircle, 
  Terminal, 
  Loader2 
} from 'lucide-react';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [audits, setAudits] = useState<AuditLog[]>([]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [heatmapData, setHeatmapData] = useState<RiskHeatPoint[]>([]);

  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [processingApproval, setProcessingApproval] = useState(false);

  const loadData = async () => {
    try {
      const [incData, apprData, auditData, summaryData, heatData] = await Promise.all([
        api.listIncidents(),
        api.listApprovals(),
        api.getAudits(),
        api.getDashboardSummary(),
        api.getRiskHeatmap()
      ]);
      setIncidents(incData);
      setApprovals(apprData);
      setAudits(auditData);
      setSummary(summaryData);
      setHeatmapData(heatData);
    } catch (err) {
      console.error('Error fetching analytics dataset:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // Poll every 10 seconds to show real-time autonomous updates
    const interval = setInterval(loadData, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleTriggerScan = async (urn: string) => {
    setTriggering(true);
    try {
      await api.triggerIncident(urn);
      await loadData();
    } catch (err) {
      console.error(err);
    } finally {
      setTriggering(false);
    }
  };

  const handleDecideApproval = async (id: string, status: 'approved' | 'rejected', comments: string) => {
    setProcessingApproval(true);
    try {
      await api.decideApproval(id, status, comments);
      await loadData();
    } catch (err) {
      console.error(err);
    } finally {
      setProcessingApproval(false);
    }
  };

  const getHealthScore = () => {
    return summary ? summary.global_health_score : 90;
  };

  if (loading) {
    return (
      <div className="h-screen w-screen bg-[#09090b] flex flex-col items-center justify-center space-y-3">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
        <span className="text-xs text-zinc-400 font-mono">Initializing PRISM Platform...</span>
      </div>
    );
  }

  return (
    <AppLayout 
      activeTab={activeTab} 
      setActiveTab={setActiveTab} 
      healthScore={getHealthScore()}
    >
      {/* 1. Dashboard View */}
      {activeTab === 'dashboard' && (
        <div className="space-y-8 animate-in fade-in duration-200">
          {/* Stat Cards */}
          {summary && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {/* Health card */}
              <div className="glass-panel p-5 rounded-lg flex items-center space-x-4">
                <div className="h-10 w-10 bg-emerald-950/50 border border-emerald-800/80 text-emerald-400 rounded-lg flex items-center justify-center">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">Global Health Score</span>
                  <span className="text-xl font-bold font-mono text-zinc-100">{summary.global_health_score}%</span>
                </div>
              </div>

              {/* Savings Card */}
              <div className="glass-panel p-5 rounded-lg flex items-center space-x-4">
                <div className="h-10 w-10 bg-indigo-950/50 border border-indigo-800/80 text-indigo-400 rounded-lg flex items-center justify-center">
                  <DollarSign className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">Realized Cost Savings</span>
                  <span className="text-xl font-bold font-mono text-zinc-100">${summary.monthly_saved_dollars}/mo</span>
                </div>
              </div>

              {/* Compliance violations */}
              <div className="glass-panel p-5 rounded-lg flex items-center space-x-4">
                <div className="h-10 w-10 bg-red-950/50 border border-red-800/80 text-red-400 rounded-lg flex items-center justify-center">
                  <FileCheck className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">Governance Violations</span>
                  <span className="text-xl font-bold font-mono text-zinc-100">{summary.governance_violations} Active</span>
                </div>
              </div>

              {/* Risk index */}
              <div className="glass-panel p-5 rounded-lg flex items-center space-x-4">
                <div className="h-10 w-10 bg-amber-950/50 border border-amber-800/80 text-amber-400 rounded-lg flex items-center justify-center">
                  <HelpCircle className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[10px] text-zinc-500 uppercase tracking-wider block">Active Threat Risk</span>
                  <span className="text-xl font-bold font-mono text-zinc-100">{summary.active_risk_index * 100}%</span>
                </div>
              </div>
            </div>
          )}

          {/* Charts & Heatmaps */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2">
              <RiskHeatmap data={heatmapData} />
            </div>

            {/* Ingestion status logs */}
            <div className="lg:col-span-1 glass-panel p-5 rounded-lg flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-4">Operations Status Funnel</h3>
                <div className="space-y-4">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-zinc-500">MAPPED ASSETS</span>
                    <span className="font-mono text-zinc-300">14 datasets</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-zinc-500">TOTAL SCANS RUN</span>
                    <span className="font-mono text-zinc-300">{summary?.incident_funnel.total}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-zinc-500">AWAITING AUTHORIZATION</span>
                    <span className="font-mono text-zinc-400 bg-amber-950 px-1.5 py-0.5 rounded text-[10px] border border-amber-800">
                      {summary?.incident_funnel.pending_gatekeeper}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-zinc-500">RESOLVED AUTONOMOUSLY</span>
                    <span className="font-mono text-zinc-300">{summary?.incident_funnel.resolved}</span>
                  </div>
                </div>
              </div>
              <div className="border-t border-zinc-800 pt-4 mt-6 text-[10px] text-zinc-500 font-mono leading-relaxed">
                PRISM observes metadata schemas, line-graphs, and data drift on DBT, Snowflake, Postgres, and Tableau.
              </div>
            </div>
          </div>

          {/* Cryptographic Audit Ledger Trail */}
          <div className="glass-panel rounded-lg overflow-hidden">
            <div className="p-4 border-b border-[#27272a] bg-[#0c0c0e] flex items-center space-x-2">
              <Terminal className="h-4 w-4 text-primary" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Cryptographic Repair Ledger</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#27272a] bg-zinc-900/20 text-zinc-500 font-mono uppercase text-[9px]">
                    <th className="p-4">Action</th>
                    <th className="p-4">Incident ID</th>
                    <th className="p-4">Actor</th>
                    <th className="p-4">Previous Block Hash</th>
                    <th className="p-4">Current Block Hash</th>
                    <th className="p-4 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272a]">
                  {audits.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-zinc-600">No cryptographic audits registered.</td>
                    </tr>
                  ) : (
                    audits.map((log) => (
                      <tr key={log.id} className="hover:bg-zinc-900/10 font-mono text-[11px]">
                        <td className="p-4 text-zinc-300 font-semibold">{log.action_taken}</td>
                        <td className="p-4 text-zinc-500">{log.incident_id?.slice(0, 8) || 'N/A'}...</td>
                        <td className="p-4 text-zinc-400">{log.actor}</td>
                        <td className="p-4 text-zinc-600" title={log.previous_hash}>{log.previous_hash?.slice(0, 16)}...</td>
                        <td className="p-4 text-primary" title={log.current_hash}>{log.current_hash.slice(0, 16)}...</td>
                        <td className="p-4 text-right text-zinc-500">
                          {new Date(log.created_at).toLocaleTimeString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'incidents' && (
        <IncidentTimeline 
          incidents={incidents} 
          onTriggerScan={handleTriggerScan} 
          isTriggering={triggering} 
        />
      )}

      {activeTab === 'lineage' && (
        <GraphExplorer />
      )}

      {activeTab === 'approvals' && (
        <ApprovalPanel 
          approvals={approvals} 
          onDecideApproval={handleDecideApproval} 
          isProcessing={processingApproval} 
        />
      )}

      {activeTab === 'memory' && (
        <MemorySearch />
      )}
    </AppLayout>
  );
};
export default App;
