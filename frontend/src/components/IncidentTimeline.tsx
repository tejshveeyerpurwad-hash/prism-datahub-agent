import React, { useState } from 'react';
import { 
  Incident, 
  Anomaly, 
  RootCause, 
  DownstreamImpact 
} from '../types';
import { 
  AlertTriangle, 
  Search, 
  Compass, 
  TrendingUp, 
  FileText, 
  CheckCircle, 
  XCircle, 
  Loader2 
} from 'lucide-react';

interface IncidentTimelineProps {
  incidents: Incident[];
  onTriggerScan: (urn: string) => void;
  isTriggering: boolean;
}

export const IncidentTimeline: React.FC<IncidentTimelineProps> = ({ 
  incidents, 
  onTriggerScan, 
  isTriggering 
}) => {
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [newUrn, setNewUrn] = useState('');

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case 'success':
      case 'resolved':
        return <span className="bg-emerald-950/80 text-emerald-400 border border-emerald-800/60 px-2 py-0.5 rounded text-[10px] uppercase font-mono">Resolved</span>;
      case 'failed':
        return <span className="bg-red-950/80 text-red-400 border border-red-800/60 px-2 py-0.5 rounded text-[10px] uppercase font-mono">Failed</span>;
      case 'pending_approval':
        return <span className="bg-amber-950/80 text-amber-400 border border-amber-800/60 px-2 py-0.5 rounded text-[10px] uppercase font-mono">Pending Gatekeeper</span>;
      default:
        return (
          <span className="bg-zinc-800 text-zinc-300 border border-zinc-700 px-2 py-0.5 rounded text-[10px] uppercase font-mono flex items-center space-x-1">
            <Loader2 className="h-2.5 w-2.5 animate-spin" />
            <span>Analyzing</span>
          </span>
        );
    }
  };

  const getSeverityBadge = (sev: string) => {
    switch (sev.toLowerCase()) {
      case 'critical':
        return <span className="bg-red-950 text-red-300 border border-red-900 px-1.5 py-0.5 rounded text-[9px] uppercase font-mono font-semibold">Critical</span>;
      case 'high':
        return <span className="bg-orange-950 text-orange-300 border border-orange-900 px-1.5 py-0.5 rounded text-[9px] uppercase font-mono">High</span>;
      case 'medium':
        return <span className="bg-amber-950 text-amber-300 border border-amber-900 px-1.5 py-0.5 rounded text-[9px] uppercase font-mono">Medium</span>;
      default:
        return <span className="bg-zinc-950 text-zinc-400 border border-zinc-800 px-1.5 py-0.5 rounded text-[9px] uppercase font-mono">Low</span>;
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* List Column */}
      <div className="lg:col-span-1 space-y-6">
        {/* Trigger scan box */}
        <div className="glass-panel p-5 rounded-lg space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Trigger Autonomous Scan</h3>
          <div className="flex space-x-2">
            <input
              type="text"
              placeholder="urn:li:dataset:(snowflake,db.public.orders)"
              value={newUrn}
              onChange={(e) => setNewUrn(e.target.value)}
              className="flex-1 bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-primary"
            />
            <button
              onClick={() => {
                if (newUrn) {
                  onTriggerScan(newUrn);
                  setNewUrn('');
                }
              }}
              disabled={isTriggering}
              className="bg-primary hover:bg-primary/80 disabled:bg-primary/50 text-white font-medium text-xs px-4 py-2 rounded transition-all duration-150 flex items-center space-x-1"
            >
              {isTriggering && <Loader2 className="h-3 w-3 animate-spin" />}
              <span>Inspect</span>
            </button>
          </div>
        </div>

        {/* Timelines list */}
        <div className="glass-panel rounded-lg overflow-hidden">
          <div className="p-4 border-b border-[#27272a] bg-[#0c0c0e]">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Incident Feed</h3>
          </div>
          <div className="divide-y divide-[#27272a] max-h-[500px] overflow-y-auto">
            {incidents.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500">No active incidents monitored.</div>
            ) : (
              incidents.map((inc) => (
                <div
                  key={inc.id}
                  onClick={() => setSelectedIncident(inc)}
                  className={`p-4 cursor-pointer transition-all duration-150 ${
                    selectedIncident?.id === inc.id 
                      ? 'bg-zinc-800/40 border-l-2 border-primary' 
                      : 'hover:bg-zinc-900/30'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-[11px] font-mono text-zinc-400 truncate max-w-[140px]" title={inc.urn}>
                      {inc.urn.split(',').pop()?.replace(')', '') || inc.urn}
                    </span>
                    {getStatusBadge(inc.status)}
                  </div>
                  <p className="text-[11px] text-zinc-400 line-clamp-2 mb-3">
                    {inc.description || 'Evaluating schema validation checks...'}
                  </p>
                  <div className="flex justify-between items-center text-[10px] text-zinc-500">
                    <span>{getSeverityBadge(inc.severity)}</span>
                    <span>{new Date(inc.created_at).toLocaleTimeString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Details Column */}
      <div className="lg:col-span-2">
        {selectedIncident ? (
          <div className="glass-panel p-6 rounded-lg space-y-6">
            {/* Header */}
            <div className="flex justify-between items-start border-b border-zinc-800 pb-4">
              <div>
                <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-mono">Target Entity URN</span>
                <h2 className="text-sm font-semibold font-mono text-zinc-200 mt-0.5 break-all">
                  {selectedIncident.urn}
                </h2>
              </div>
              <div className="flex items-center space-x-2">
                {getSeverityBadge(selectedIncident.severity)}
                {getStatusBadge(selectedIncident.status)}
              </div>
            </div>

            {/* Agent workflow highlights */}
            <div className="space-y-3 bg-zinc-900/40 border border-zinc-800/80 p-4 rounded-lg">
              <h4 className="text-[10px] text-zinc-500 uppercase tracking-wider">Multi-Agent Workflow Stages</h4>
              <div className="grid grid-cols-5 gap-2 text-center text-[9px]">
                <div className={`p-1.5 rounded font-mono ${selectedIncident.anomalies ? 'bg-indigo-950 text-indigo-400 border border-indigo-800/60' : 'bg-zinc-800 text-zinc-500'}`}>
                  Observer
                </div>
                <div className={`p-1.5 rounded font-mono ${selectedIncident.downstream_impact ? 'bg-indigo-950 text-indigo-400 border border-indigo-800/60' : 'bg-zinc-800 text-zinc-500'}`}>
                  Dependency
                </div>
                <div className={`p-1.5 rounded font-mono ${selectedIncident.failure_prediction ? 'bg-indigo-950 text-indigo-400 border border-indigo-800/60' : 'bg-zinc-800 text-zinc-500'}`}>
                  Predictor
                </div>
                <div className={`p-1.5 rounded font-mono ${selectedIncident.root_causes ? 'bg-indigo-950 text-indigo-400 border border-indigo-800/60' : 'bg-zinc-800 text-zinc-500'}`}>
                  Investigator
                </div>
                <div className={`p-1.5 rounded font-mono ${selectedIncident.repair_plan ? 'bg-indigo-950 text-indigo-400 border border-indigo-800/60' : 'bg-zinc-800 text-zinc-500'}`}>
                  Execution
                </div>
              </div>
            </div>

            {/* Content Tabs / Sections */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Column: Anomalies & Root Causes */}
              <div className="space-y-6">
                <div>
                  <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-3 flex items-center space-x-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                    <span>Observer Anomalies</span>
                  </h3>
                  <div className="space-y-2">
                    {selectedIncident.anomalies?.map((a, idx) => (
                      <div key={idx} className="bg-zinc-900/60 border border-zinc-800 p-3 rounded text-xs space-y-1">
                        <div className="flex justify-between font-mono text-[10px]">
                          <span className="text-amber-500">{a.type}</span>
                          <span className="text-zinc-500">Field: {a.field}</span>
                        </div>
                        <p className="text-zinc-400 text-[11px] leading-relaxed">{a.message}</p>
                      </div>
                    )) || <p className="text-xs text-zinc-500">No anomalies loaded.</p>}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-3 flex items-center space-x-1.5">
                    <Compass className="h-3.5 w-3.5 text-indigo-400" />
                    <span>Root Causes Diagnosed</span>
                  </h3>
                  <div className="space-y-2">
                    {selectedIncident.root_causes?.map((rc, idx) => (
                      <div key={idx} className="bg-zinc-900/60 border border-zinc-800 p-3 rounded text-xs space-y-1">
                        <div className="flex justify-between font-mono text-[10px]">
                          <span className="text-indigo-400 font-semibold">{rc.issue}</span>
                          <span className="text-zinc-500">Confidence: {rc.confidence * 100}%</span>
                        </div>
                        <p className="text-zinc-400 text-[11px] leading-relaxed mb-2">{rc.reasoning}</p>
                        <div className="text-[9px] text-zinc-500 bg-zinc-950 p-1.5 rounded font-mono">
                          Mitigation: {rc.mitigation_ref}
                        </div>
                      </div>
                    )) || <p className="text-xs text-zinc-500">No diagnostic report available.</p>}
                  </div>
                </div>
              </div>

              {/* Right Column: Lineage Downstream Impact & Repair Plan */}
              <div className="space-y-6">
                <div>
                  <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-3 flex items-center space-x-1.5">
                    <TrendingUp className="h-3.5 w-3.5 text-purple-400" />
                    <span>Cascading Failure Prediction</span>
                  </h3>
                  {selectedIncident.failure_prediction ? (
                    <div className="bg-zinc-900/60 border border-zinc-800 p-4 rounded text-xs space-y-3">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-zinc-950 p-2.5 rounded text-center">
                          <span className="text-[10px] text-zinc-500 block">Failure Risk</span>
                          <span className="text-lg font-mono font-bold text-red-400">
                            {selectedIncident.failure_prediction.failure_probability * 100}%
                          </span>
                        </div>
                        <div className="bg-zinc-950 p-2.5 rounded text-center">
                          <span className="text-[10px] text-zinc-500 block">Cascades Horizon</span>
                          <span className="text-lg font-mono font-bold text-amber-400">
                            {selectedIncident.failure_prediction.time_horizon}
                          </span>
                        </div>
                      </div>
                      <p className="text-zinc-400 text-[11px] leading-relaxed">
                        {selectedIncident.failure_prediction.narrative}
                      </p>
                    </div>
                  ) : <p className="text-xs text-zinc-500">No predictions generated.</p>}
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-3 flex items-center space-x-1.5">
                    <FileText className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Mitigation & Repair Plan</span>
                  </h3>
                  {selectedIncident.repair_plan ? (
                    <div className="bg-zinc-900/60 border border-zinc-800 p-4 rounded text-xs space-y-3">
                      <div className="flex justify-between items-center border-b border-zinc-800 pb-2">
                        <span className="font-semibold text-zinc-200 text-[11px]">
                          {selectedIncident.repair_plan.title}
                        </span>
                        <span className={`text-[9px] px-1 rounded uppercase font-mono ${
                          selectedIncident.repair_plan.risk === 'HIGH' ? 'bg-red-950 text-red-400 border border-red-800' :
                          selectedIncident.repair_plan.risk === 'MEDIUM' ? 'bg-amber-950 text-amber-400 border border-amber-800' :
                          'bg-emerald-950 text-emerald-400 border border-emerald-800'
                        }`}>
                          {selectedIncident.repair_plan.risk} Risk
                        </span>
                      </div>
                      <p className="text-zinc-400 text-[11px]">
                        {selectedIncident.repair_plan.description}
                      </p>
                      <div className="text-[9px] text-zinc-500 bg-zinc-950 p-2.5 rounded font-mono break-all leading-normal">
                        <strong>Action Type:</strong> {selectedIncident.repair_plan.action_type}<br />
                        <strong>Rollback Path:</strong> {selectedIncident.repair_plan.rollback_plan}
                      </div>
                    </div>
                  ) : <p className="text-xs text-zinc-500 font-mono">No repair script formulated.</p>}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="glass-panel p-16 rounded-lg text-center text-zinc-500 flex flex-col items-center justify-center space-y-3">
            <Compass className="h-8 w-8 text-zinc-600 animate-pulse" />
            <div className="text-xs">Select an active incident from the timeline grid feed to inspect the deep DataHub metadata details, predictive analytical models, and repair executions.</div>
          </div>
        )}
      </div>
    </div>
  );
};
export default IncidentTimeline;
