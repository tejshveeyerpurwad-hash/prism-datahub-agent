import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Incident } from '../types';
import {
  AlertTriangle, Compass, TrendingUp, FileText, Loader2, Zap, Search,
  Activity, Clock, CheckCircle, XCircle,
} from 'lucide-react';

interface IncidentTimelineProps {
  incidents: Incident[];
  onTriggerScan: (urn: string) => void;
  isTriggering: boolean;
}

const statusBadge = (status: string) => {
  const s = status.toLowerCase();
  if (s === 'success' || s === 'resolved') return <span className="badge bg-emerald-950/80 text-emerald-400 border-emerald-800/60"><CheckCircle className="h-2.5 w-2.5" />Resolved</span>;
  if (s === 'failed') return <span className="badge bg-red-950/80 text-red-400 border-red-800/60"><XCircle className="h-2.5 w-2.5" />Failed</span>;
  if (s === 'pending_approval') return <span className="badge bg-amber-950/80 text-amber-400 border-amber-800/60"><Clock className="h-2.5 w-2.5" />Pending Gate</span>;
  return <span className="badge bg-zinc-800 text-zinc-300 border-zinc-700"><Loader2 className="h-2.5 w-2.5 animate-spin" />Analyzing</span>;
};

const severityBadge = (sev: string) => {
  switch (sev.toLowerCase()) {
    case 'critical': return <span className="badge bg-red-950 text-red-300 border-red-900">Critical</span>;
    case 'high':     return <span className="badge bg-orange-950 text-orange-300 border-orange-900">High</span>;
    case 'medium':   return <span className="badge bg-amber-950 text-amber-300 border-amber-900">Medium</span>;
    default:         return <span className="badge bg-zinc-950 text-zinc-400 border-zinc-800">Low</span>;
  }
};

const SAMPLE_URNS = [
  'urn:li:dataset:(urn:li:dataPlatform:snowflake,db.public.orders,PROD)',
  'urn:li:dataset:(urn:li:dataPlatform:postgres,app.users,PROD)',
  'urn:li:dataset:(urn:li:dataPlatform:dbt,analytics.daily_revenue,PROD)',
];

export const IncidentTimeline: React.FC<IncidentTimelineProps> = ({ incidents, onTriggerScan, isTriggering }) => {
  const [selected, setSelected] = useState<Incident | null>(null);
  const [newUrn, setNewUrn] = useState('');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left: Feed */}
      <div className="lg:col-span-1 space-y-5">
        {/* Trigger */}
        <div className="glass-panel p-5 rounded-xl space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
            <Zap className="h-3.5 w-3.5 text-primary" />Trigger Scan
          </h3>
          <div className="flex gap-2">
            <input type="text" placeholder="urn:li:dataset:..." value={newUrn}
              onChange={e => setNewUrn(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && newUrn) { onTriggerScan(newUrn); setNewUrn(''); } }}
              className="input-field text-xs py-2" aria-label="Dataset URN" />
            <motion.button onClick={() => { if (newUrn) { onTriggerScan(newUrn); setNewUrn(''); } }}
              disabled={isTriggering || !newUrn} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
              className="btn-primary text-xs px-3 py-2 flex items-center gap-1.5" aria-label="Trigger scan">
              {isTriggering ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">Scan</span>
            </motion.button>
          </div>
          <div className="space-y-1">
            <span className="text-[8px] text-zinc-600 uppercase tracking-widest font-mono">Quick scan</span>
            {SAMPLE_URNS.map(u => (
              <button key={u} onClick={() => onTriggerScan(u)} disabled={isTriggering}
                className="block w-full text-left text-[10px] text-zinc-500 hover:text-zinc-300 font-mono truncate transition-colors py-1">
                {u}
              </button>
            ))}
          </div>
        </div>

        {/* Feed */}
        <div className="glass-panel rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-800/60 bg-zinc-900/20">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
              <Activity className="h-3.5 w-3.5" />
              Live Feed
              {incidents.length > 0 && (
                <span className="ml-auto bg-primary/20 text-primary border border-primary/30 px-1.5 py-0.5 rounded text-[9px] font-mono">{incidents.length}</span>
              )}
            </h3>
          </div>
          <div className="divide-y divide-zinc-800/40 max-h-[520px] overflow-y-auto">
            {incidents.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-600">
                <Compass className="h-6 w-6 text-zinc-700 mx-auto mb-2" />
                No incidents yet. Use Quick Scan above.
              </div>
            ) : incidents.map((inc, i) => (
              <motion.button key={inc.id} initial={{ opacity: 0, x: -5 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.02 }}
                onClick={() => setSelected(inc)}
                className={`w-full text-left p-4 transition-all duration-150 ${
                  selected?.id === inc.id ? 'bg-zinc-800/40 border-l-2 border-primary' : 'hover:bg-zinc-900/30'
                }`}>
                <div className="flex justify-between items-start mb-1.5">
                  <span className="text-[10px] font-mono text-zinc-400 truncate max-w-[130px]" title={inc.urn}>
                    {inc.urn.split(',').slice(-2, -1)[0]?.replace('(', '') ?? inc.urn.slice(0, 20)}
                  </span>
                  {statusBadge(inc.status)}
                </div>
                <p className="text-[11px] text-zinc-500 line-clamp-1 mb-2">{inc.description ?? 'Evaluating metadata...'}</p>
                <div className="flex justify-between items-center">
                  {severityBadge(inc.severity)}
                  <span className="text-[10px] text-zinc-600 font-mono">{new Date(inc.created_at).toLocaleTimeString()}</span>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Detail */}
      <div className="lg:col-span-2">
        <AnimatePresence mode="wait">
          {selected ? (
            <motion.div key={selected.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <IncidentDetail incident={selected} />
            </motion.div>
          ) : (
            <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="glass-panel p-16 rounded-xl text-center text-zinc-500 flex flex-col items-center justify-center space-y-3 h-full min-h-[400px]">
              <Compass className="h-8 w-8 text-zinc-700 animate-pulse" />
              <p className="text-xs max-w-xs">Select an incident to inspect the full DataHub metadata context, predictive analysis, and repair strategy.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

const IncidentDetail: React.FC<{ incident: Incident }> = ({ incident: inc }) => {
  const [tab, setTab] = useState<'observe' | 'rca' | 'predict' | 'repair'>('observe');

  const tabs = [
    { id: 'observe' as const, label: 'Anomalies', icon: AlertTriangle, color: 'text-amber-400' },
    { id: 'rca' as const, label: 'Root Cause', icon: Search, color: 'text-indigo-400' },
    { id: 'predict' as const, label: 'Prediction', icon: TrendingUp, color: 'text-purple-400' },
    { id: 'repair' as const, label: 'Repair Plan', icon: FileText, color: 'text-emerald-400' },
  ];

  return (
    <div className="glass-panel p-6 rounded-xl space-y-5">
      {/* Header */}
      <div className="flex justify-between items-start border-b border-zinc-800/60 pb-4">
        <div className="min-w-0 flex-1">
          <span className="text-[8px] text-zinc-500 uppercase tracking-widest font-mono">Target URN</span>
          <p className="text-xs font-mono text-zinc-300 mt-0.5 break-all">{inc.urn}</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0 ml-4">
          {severityBadge(inc.severity)}
          {statusBadge(inc.status)}
        </div>
      </div>

      {/* Agent Stage Pills */}
      <div className="grid grid-cols-5 gap-1.5 bg-zinc-900/40 border border-zinc-800/60 p-3 rounded-lg">
        {[
          ['Observer', !!inc.anomalies?.length],
          ['Dependency', !!inc.downstream_impact?.length],
          ['Predictor', !!inc.failure_prediction],
          ['Investigator', !!inc.root_causes?.length],
          ['Execution', !!inc.repair_plan],
        ].map(([label, done], i) => (
          <motion.div key={label as string} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className={`p-1.5 rounded text-center text-[9px] font-mono ${done ? 'agent-pill-active' : 'agent-pill-pending'}`}>
            {label as string}
          </motion.div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-0.5 border-b border-zinc-800/60 pb-3" role="tablist" aria-label="Incident detail">
        {tabs.map(({ id, label, icon: Icon, color }) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`text-[10px] font-medium px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
              tab === id ? 'bg-zinc-800 text-white' : 'text-zinc-500 hover:text-zinc-300'
            }`}>
            <Icon className={`h-3 w-3 ${tab === id ? color : ''}`} />
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
          {tab === 'observe' && (
            <div>
              <h4 className="section-header"><AlertTriangle className="h-3.5 w-3.5 text-amber-400" />Detected Anomalies</h4>
              {inc.anomalies?.length ? inc.anomalies.map((a, i) => (
                <div key={i} className="card-inner space-y-1">
                  <div className="flex justify-between text-[10px] font-mono">
                    <span className="text-amber-400 font-medium">{a.type}</span>
                    <span className="text-zinc-500">field: {a.field}</span>
                  </div>
                  <p className="text-zinc-400 text-[11px]">{a.message}</p>
                </div>
              )) : <p className="text-xs text-zinc-600">No anomalies loaded yet.</p>}
            </div>
          )}
          {tab === 'rca' && (
            <div>
              <h4 className="section-header"><Search className="h-3.5 w-3.5 text-indigo-400" />Root Cause Diagnoses</h4>
              {inc.root_causes?.length ? inc.root_causes.map((rc, i) => (
                <div key={i} className="card-inner space-y-1.5">
                  <div className="flex justify-between text-[10px] font-mono">
                    <span className="text-indigo-400 font-semibold">{rc.issue}</span>
                    <span className="text-zinc-500">Conf: {Math.round(rc.confidence * 100)}%</span>
                  </div>
                  <p className="text-zinc-400 text-[11px] leading-relaxed">{rc.reasoning}</p>
                  <div className="text-[8px] font-mono text-zinc-600 bg-zinc-950 px-2 py-1 rounded">→ {rc.mitigation_ref}</div>
                </div>
              )) : <p className="text-xs text-zinc-600">Root cause analysis pending.</p>}
            </div>
          )}
          {tab === 'predict' && (
            <div>
              <h4 className="section-header"><TrendingUp className="h-3.5 w-3.5 text-purple-400" />Failure Prediction</h4>
              {inc.failure_prediction ? (
                <div className="card-inner space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { label: 'Failure Prob', value: `${Math.round((inc.failure_prediction.failure_probability ?? 0) * 100)}%`, color: 'text-red-400' },
                      { label: 'Impact Depth', value: `${inc.failure_prediction.estimated_impact_depth} assets`, color: 'text-amber-400' },
                      { label: 'Time Horizon', value: inc.failure_prediction.time_horizon, color: 'text-purple-400' },
                    ].map(m => (
                      <div key={m.label} className="bg-zinc-950 rounded p-2.5 text-center">
                        <span className="text-[8px] text-zinc-500 block uppercase tracking-wider font-mono">{m.label}</span>
                        <span className={`text-sm font-mono font-bold ${m.color}`}>{m.value}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-zinc-400 text-[11px] leading-relaxed">{inc.failure_prediction.narrative}</p>
                </div>
              ) : <p className="text-xs text-zinc-600">No prediction data yet.</p>}
            </div>
          )}
          {tab === 'repair' && (
            <div>
              <h4 className="section-header"><FileText className="h-3.5 w-3.5 text-emerald-400" />Autonomous Repair Plan</h4>
              {inc.repair_plan ? (
                <div className="card-inner space-y-3">
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-xs font-semibold text-zinc-200">{inc.repair_plan.title}</span>
                    <span className={`badge-sm ${inc.repair_plan.risk === 'HIGH' ? 'bg-red-950 text-red-400 border-red-800' : inc.repair_plan.risk === 'MEDIUM' ? 'bg-amber-950 text-amber-400 border-amber-800' : 'bg-emerald-950 text-emerald-400 border-emerald-800'}`}>
                      {inc.repair_plan.risk} Risk
                    </span>
                  </div>
                  <p className="text-zinc-400 text-[11px] leading-relaxed">{inc.repair_plan.description}</p>
                  <div className="text-[10px] font-mono text-zinc-500 bg-zinc-950 p-3 rounded space-y-1">
                    <div><span className="text-zinc-400">Action:</span> {inc.repair_plan.action_type}</div>
                    <div><span className="text-zinc-400">Rollback:</span> {inc.repair_plan.rollback_plan}</div>
                  </div>
                  {inc.repair_plan.details?.diff && (
                    <pre className="text-[10px] font-mono bg-zinc-950 border border-zinc-800 p-3 rounded overflow-x-auto max-h-48 text-zinc-400 whitespace-pre-wrap">{inc.repair_plan.details.diff}</pre>
                  )}
                </div>
              ) : <p className="text-xs text-zinc-600">No repair plan formulated yet.</p>}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

export default IncidentTimeline;
