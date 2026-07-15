import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity, AlertTriangle, CheckCircle, Shield, GitPullRequest, Loader2, Play,
  Database, TrendingDown, DollarSign, BrainCircuit, Network, FileCheck, Zap, Search,
  BarChart3, Layers, FileDiff,
} from 'lucide-react';
import { Incident, AgentAction, RemediationPlan, RiskFactor } from '../types';
import { scenario } from '../services/api';
import { PrismApiError } from '../services/api';

interface DownstreamAsset {
  urn: string; name: string; type: string; platform: string;
  impact_score: number; status: string; relationship_type: string;
  description: string; owner: string; team: string;
}

const AGENT_COLORS: Record<string, string> = {
  enterprise_observer: 'border-l-violet-500 bg-violet-950/10',
  dependency_intelligence: 'border-l-indigo-500 bg-indigo-950/10',
  failure_predictor: 'border-l-amber-500 bg-amber-950/10',
  root_cause_investigator: 'border-l-orange-500 bg-orange-950/10',
  repair_planner: 'border-l-blue-500 bg-blue-950/10',
  governance_guardian: 'border-l-emerald-500 bg-emerald-950/10',
  cost_optimizer: 'border-l-teal-500 bg-teal-950/10',
  executive_intelligence: 'border-l-purple-500 bg-purple-950/10',
  safe_execution: 'border-l-red-500 bg-red-950/10',
  enterprise_memory: 'border-l-cyan-500 bg-cyan-950/10',
};

const AGENT_LABELS: Record<string, string> = {
  enterprise_observer: 'Observer Agent',
  dependency_intelligence: 'Dependency Intelligence',
  failure_predictor: 'Failure Predictor',
  root_cause_investigator: 'Root Cause Investigator',
  repair_planner: 'Repair Planner',
  governance_guardian: 'Governance Guardian',
  cost_optimizer: 'Cost Optimizer',
  executive_intelligence: 'Executive Intelligence',
  safe_execution: 'Safe Execution',
  enterprise_memory: 'Enterprise Memory',
};

export const CommandCenter: React.FC = () => {
  const [phase, setPhase] = useState<'welcome' | 'seeding' | 'active' | 'approving' | 'resolved'>('welcome');
  const [scenarioData, setScenarioData] = useState<Record<string, any> | null>(null);
  const [incident, setIncident] = useState<Incident | null>(null);
  const [agentActions, setAgentActions] = useState<AgentAction[]>([]);
  const [remediationPlans, setRemediationPlans] = useState<RemediationPlan[]>([]);
  const [riskAssessment, setRiskAssessment] = useState<{ overall_risk_score: number; overall_risk_level: string; factors: RiskFactor[] } | null>(null);
  const [activePlanId, setActivePlanId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [visibleActions, setVisibleActions] = useState(0);
  const timelineRef = useRef<HTMLDivElement>(null);

  const seedScenario = useCallback(async () => {
    setPhase('seeding'); setLoading(true); setError('');
    try {
      const result = await scenario.seed();
      if ((result as any).status === 'exists') await loadScenario();
      else { await loadScenario(); animateTimeline(); }
    } catch (err) {
      setError(err instanceof PrismApiError ? err.message : 'Failed to initialize scenario');
      setPhase('welcome');
    } finally { setLoading(false); }
  }, []);

  const loadScenario = useCallback(async () => {
    try {
      const data = await scenario.status() as Record<string, any>;
      setScenarioData(data);
      if (data.incident) setIncident(data.incident as Incident);
      if (data.agent_actions) setAgentActions(data.agent_actions as AgentAction[]);
      if (data.remediation_plans) setRemediationPlans(data.remediation_plans as RemediationPlan[]);
      if (data.risk_assessment) setRiskAssessment(data.risk_assessment as any);
      if (data.incident?.status === 'success') { setPhase('resolved'); setVisibleActions((data.agent_actions?.length || 0) + 2); }
      else if (data.incident?.status === 'pending_approval') { setPhase('active'); animateTimeline(); }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { loadScenario(); }, [loadScenario]);

  const animateTimeline = () => {
    const actions = agentActions;
    if (!actions.length) return;
    setVisibleActions(0);
    let i = 0;
    const iv = setInterval(() => {
      i++;
      if (i <= actions.length) {
        setVisibleActions(i);
        timelineRef.current?.scrollTo({ top: timelineRef.current.scrollHeight, behavior: 'smooth' });
      }
      if (i >= actions.length + 5) clearInterval(iv);
    }, 400);
  };

  const handleApprove = async () => {
    if (!incident) return;
    setPhase('approving');
    try {
      const result = await scenario.approve(incident.id) as Record<string, any>;
      if (result.status === 'resolved') { setPhase('resolved'); await loadScenario(); }
    } catch (err) {
      setError(err instanceof PrismApiError ? err.message : 'Failed to approve');
      setPhase('active');
    }
  };

  const downstreamAssets = (incident?.downstream_impact || []) as unknown as DownstreamAsset[];

  const container = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.05 } },
  };
  const cardVariants = {
    hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 },
  };

  return (
    <AnimatePresence mode="wait">
      {phase === 'welcome' && (
        <motion.div key="welcome" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="min-h-[calc(100vh-6rem)] flex items-center justify-center">
          <div className="max-w-2xl w-full text-center">
            <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring' }}
              className="h-16 w-16 brand-gradient rounded-2xl flex items-center justify-center glow-indigo-strong mx-auto mb-6">
              <Zap className="h-8 w-8 text-white" />
            </motion.div>
            <h1 className="text-3xl font-bold text-white mb-3">Enterprise Command Center</h1>
            <p className="text-sm text-zinc-400 mb-2 max-w-lg mx-auto leading-relaxed">
              Experience PRISM autonomously detecting, analyzing, and resolving a production schema drift incident
              — from anomaly detection to verified remediation — all powered by DataHub intelligence.
            </p>

            <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-3 gap-4 my-10">
              {[
                { icon: Activity, label: 'Anomaly Detection', desc: 'DataHub schema polling catches drift before pipeline failure', color: 'text-violet-400' },
                { icon: Network, label: 'Lineage Tracing', desc: 'Maps downstream impact across ETL, dashboards, ML models', color: 'text-indigo-400' },
                { icon: BrainCircuit, label: 'Autonomous Repair', desc: 'Generates, risks, recommends, and executes remediation', color: 'text-blue-400' },
              ].map((item, i) => {
                const Icon = item.icon;
                return (
                  <motion.div key={i} variants={cardVariants} className="glass-card p-5 rounded-xl text-left">
                    <Icon className={`h-6 w-6 ${item.color} mb-3`} />
                    <h3 className="text-xs font-semibold text-zinc-200 mb-1">{item.label}</h3>
                    <p className="text-[10px] text-zinc-500 leading-relaxed">{item.desc}</p>
                  </motion.div>
                );
              })}
            </motion.div>

            <motion.div variants={container} initial="hidden" animate="show"
              className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 mb-8 text-left">
              <h3 className="text-xs font-semibold text-zinc-300 mb-2 flex items-center gap-2">
                <Database className="h-3.5 w-3.5 text-primary" />
                <span>Scenario: Production Schema Drift</span>
              </h3>
              <p className="text-[10px] text-zinc-500 font-mono leading-relaxed">
                A breaking schema change on <span className="text-zinc-300">db.public.orders.amount</span> is detected.
                PRISM traces lineage via DataHub, predicts business impact, identifies root cause,
                generates plans, requests approval, executes rollback, and writes organizational memory.
              </p>
            </motion.div>

            {error && <div className="bg-red-950/40 border border-red-800/40 text-red-400 text-[11px] px-4 py-3 rounded-xl mb-6">{error}</div>}

            <motion.button onClick={seedScenario} disabled={loading} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
              className="inline-flex items-center gap-2 bg-primary hover:bg-primary-dark disabled:opacity-50 text-white font-medium text-sm px-8 py-4 rounded-xl transition-all glow-indigo">
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />}
              <span>{loading ? 'Initializing PRISM Agents...' : 'Launch Enterprise Scenario Demo'}</span>
            </motion.button>
            <p className="text-[9px] text-zinc-700 font-mono mt-4">All agent actions are pre-computed from the actual PRISM multi-agent pipeline.</p>
          </div>
        </motion.div>
      )}

      {phase === 'seeding' && (
        <motion.div key="seeding" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="min-h-[calc(100vh-6rem)] flex items-center justify-center">
          <div className="text-center">
            <div className="h-16 w-16 brand-gradient rounded-2xl flex items-center justify-center glow-indigo mx-auto mb-4">
              <Loader2 className="h-8 w-8 text-white animate-spin" />
            </div>
            <h2 className="text-lg font-semibold text-zinc-200 mb-4">Deploying Autonomous Agents</h2>
            <div className="space-y-2 text-[10px] text-zinc-500 font-mono">
              {['Connecting to DataHub metadata graph...', 'Initializing Observer Agent...', 'Loading schema drift scenario...'].map((s, i) => (
                <motion.p key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.3 }}>{s}</motion.p>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {phase === 'approving' && (
        <motion.div key="approving" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="min-h-[calc(100vh-6rem)] flex items-center justify-center">
          <div className="text-center">
            <div className="h-16 w-16 bg-amber-950/60 border border-amber-800/60 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Loader2 className="h-8 w-8 text-amber-400 animate-spin" />
            </div>
            <h2 className="text-lg font-semibold text-zinc-200 mb-4">Executing Safe Rollback</h2>
            <div className="space-y-2 text-[10px] text-zinc-500 font-mono">
              {[
                'Reverting orders_api@v2.14.3...',
                'Restoring amount column type...',
                'Verifying schema assertion via DataHub...',
                'Writing organizational knowledge...',
              ].map((s, i) => (
                <motion.p key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.3 }}><span className="text-zinc-400">{s}</span></motion.p>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {(phase === 'active' || phase === 'resolved') && (
        <motion.div key="active" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
          {/* Resolution Banner */}
          <AnimatePresence>
            {phase === 'resolved' && (
              <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="bg-emerald-950/40 border border-emerald-800/40 rounded-xl p-4 flex items-start gap-3">
                <CheckCircle className="h-5 w-5 text-emerald-400 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-xs text-emerald-300 font-semibold">Incident Resolved Autonomously</p>
                  <p className="text-[10px] text-emerald-500/80 font-mono mt-0.5">
                    Schema drift on db.public.orders was detected, analyzed, and repaired in 3.1 minutes. Knowledge saved to Enterprise Memory.
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Activity Timeline */}
            <div className="lg:col-span-1 glass-panel rounded-xl overflow-hidden flex flex-col max-h-[600px]">
              <div className="px-4 py-3.5 border-b border-zinc-800/60 bg-zinc-900/30 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Agent Activity</h3>
                </div>
                <span className="text-[9px] text-zinc-600 font-mono">{agentActions.length} steps</span>
              </div>
              <div ref={timelineRef} className="flex-1 overflow-y-auto p-3 space-y-1">
                <AnimatePresence>
                  {agentActions.slice(0, visibleActions).map((action, i) => {
                    const agentKey = action.details?.agent || action.actor;
                    const borderCls = AGENT_COLORS[agentKey] || 'border-l-zinc-600 bg-zinc-950/10';
                    const IconMap: Record<string, any> = {
                      schema_change_detected: Activity, downstream_impact_mapped: Network, business_impact_estimated: TrendingDown,
                      root_cause_identified: Search, remediation_plans_generated: Layers, compliance_check_passed: FileCheck,
                      cost_impact_calculated: DollarSign, repair_recommended: BarChart3, approval_requested: GitPullRequest,
                      repair_verified: CheckCircle, organizational_memory_written: BrainCircuit,
                    };
                    const Icon = IconMap[action.action_taken] || Activity;
                    return (
                      <motion.div key={action.id || i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }}
                        className={`border-l-2 pl-3 py-2.5 rounded-r-lg ${borderCls}`}>
                        <div className="flex items-start gap-2.5">
                          <div className="mt-0.5"><Icon className="h-3.5 w-3.5 text-zinc-400" /></div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                              <span className="text-[8px] font-mono text-zinc-500 uppercase tracking-wider">{AGENT_LABELS[agentKey] || action.actor}</span>
                              {action.details?.duration_ms && <span className="text-[7px] text-zinc-700 font-mono">{action.details.duration_ms}ms</span>}
                              <span className={`text-[7px] font-mono px-1 py-0.5 rounded ${
                                action.details?.severity === 'critical' ? 'bg-red-950/40 text-red-400' :
                                action.details?.severity === 'high' ? 'bg-orange-950/40 text-orange-400' :
                                'bg-zinc-800/40 text-zinc-500'
                              }`}>{action.details?.severity || 'info'}</span>
                            </div>
                            <p className="text-[11px] text-zinc-200 font-medium leading-snug">{action.details?.summary || action.action_taken}</p>
                            <p className="text-[8px] text-zinc-500 mt-0.5 leading-relaxed line-clamp-2">{action.details?.detail}</p>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
                {visibleActions < agentActions.length && (
                  <div className="text-center py-3"><Loader2 className="h-4 w-4 animate-spin text-primary mx-auto" /></div>
                )}
              </div>
            </div>

            {/* Right: Incident Detail + Plans */}
            <div className="lg:col-span-2 space-y-4">
              {/* Incident Header */}
              {incident && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-panel p-5 rounded-xl">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className={`badge-sm ${
                          incident.severity === 'critical' ? 'bg-red-950/60 border-red-800/60 text-red-400' :
                          incident.severity === 'high' ? 'bg-orange-950/60 border-orange-800/60 text-orange-400' :
                          'bg-amber-950/60 border-amber-800/60 text-amber-400'
                        }`}>{incident.severity.toUpperCase()}</span>
                        <span className={`badge-sm ${
                          incident.status === 'success' ? 'bg-emerald-950/60 border-emerald-800/60 text-emerald-400' :
                          incident.status === 'pending_approval' ? 'bg-amber-950/60 border-amber-800/60 text-amber-400' :
                          'bg-blue-950/60 border-blue-800/60 text-blue-400'
                        }`}>{incident.status.replace('_', ' ').toUpperCase()}</span>
                        <span className="text-[8px] text-zinc-600 font-mono truncate max-w-[200px]">{incident.urn}</span>
                      </div>
                      <h2 className="text-base font-semibold text-zinc-100 mt-1">{scenarioData?.scenario?.title || 'Production Schema Drift'}</h2>
                      <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">{scenarioData?.scenario?.summary || incident.description}</p>
                    </div>
                    {phase === 'active' && (
                      <motion.button onClick={handleApprove} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                        className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium px-4 py-2.5 rounded-lg transition-all flex-shrink-0 ml-4">
                        <Zap className="h-3.5 w-3.5" /><span>Approve & Execute</span>
                      </motion.button>
                    )}
                  </div>

                  <AnimatePresence>
                    {incident.anomalies && incident.anomalies.length > 0 && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                        className="bg-red-950/20 border border-red-800/30 rounded-lg p-3 mb-4 overflow-hidden">
                        <div className="flex items-center gap-2 mb-1">
                          <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-red-400">Detected Anomaly</span>
                        </div>
                        {(incident.anomalies as any[]).map((anomaly, i) => (
                          <p key={i} className="text-[10px] text-red-300 font-mono">
                            Schema drift on <span className="text-red-200 font-semibold">{anomaly.field}</span>
                            {(anomaly as any).previous_type && <>: {(anomaly as any).previous_type} → {(anomaly as any).current_type}</>}
                          </p>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )}

              {/* Root Cause */}
              {incident?.root_causes && (incident.root_causes as any[]).length > 0 && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="glass-panel p-4 rounded-xl">
                  <h3 className="section-header"><Search className="h-3.5 w-3.5" />Root Cause Analysis</h3>
                  {(incident.root_causes as any[]).map((rc, i) => (
                    <div key={i} className="card-inner mb-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[11px] text-red-400 font-semibold">{rc.issue}</span>
                        <span className="badge-sm bg-zinc-800/60 text-zinc-400 border-zinc-700/50">{(rc.confidence * 100).toFixed(0)}% confidence</span>
                      </div>
                      <p className="text-[10px] text-zinc-400 leading-relaxed">{rc.reasoning}</p>
                      <div className="text-[8px] font-mono text-zinc-600 bg-zinc-950 px-2 py-1 rounded mt-1">→ {rc.mitigation_ref}</div>
                    </div>
                  ))}
                </motion.div>
              )}

              {/* Downstream Impact */}
              {downstreamAssets.length > 0 && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="glass-panel p-4 rounded-xl">
                  <h3 className="section-header"><Network className="h-3.5 w-3.5" />Downstream Impact ({downstreamAssets.length} assets)</h3>
                  <div className="space-y-2">
                    {downstreamAssets.map((asset, i) => (
                      <motion.div key={i} initial={{ opacity: 0, x: -5 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}
                        className="flex items-center gap-3 bg-zinc-900/40 border border-zinc-800/40 rounded-lg p-3">
                        <div className={`h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                          asset.status === 'failing' ? 'bg-red-950/60 border border-red-800/40 text-red-400' :
                          asset.status === 'stale_data' ? 'bg-amber-950/60 border border-amber-800/40 text-amber-400' :
                          'bg-zinc-800/60 border border-zinc-700/40 text-zinc-400'
                        }`}>
                          {asset.type?.includes('ML') ? <BrainCircuit className="h-4 w-4" /> :
                           asset.type?.includes('Dashboard') ? <BarChart3 className="h-4 w-4" /> :
                           <Database className="h-4 w-4" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-zinc-200 font-medium">{asset.name}</span>
                            <span className={`badge-sm ${
                              asset.status === 'failing' ? 'bg-red-950/40 border-red-800/40 text-red-400' :
                              asset.status === 'stale_data' ? 'bg-amber-950/40 border-amber-800/40 text-amber-400' :
                              'bg-zinc-800/40 border-zinc-700/40 text-zinc-500'
                            }`}>{asset.status.replace('_', ' ')}</span>
                          </div>
                          <p className="text-[9px] text-zinc-500 mt-0.5">{asset.description}</p>
                          <div className="flex items-center gap-2 mt-1 text-[8px] text-zinc-600 font-mono">
                            <span>{asset.type}</span><span>·</span><span>{asset.platform}</span><span>·</span>
                            <span>Owner: {asset.owner}</span><span>·</span>
                            <span>Impact: {(asset.impact_score * 100).toFixed(0)}%</span>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* Risk Assessment */}
              {riskAssessment && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="glass-panel p-4 rounded-xl">
                  <h3 className="section-header"><Shield className="h-3.5 w-3.5" />Risk Assessment — Score: {riskAssessment.overall_risk_score}/100 ({riskAssessment.overall_risk_level})</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {riskAssessment.factors.map((factor, i) => (
                      <div key={i} className="bg-zinc-900/40 border border-zinc-800/40 rounded-lg p-3">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] text-zinc-300 font-medium">{factor.name}</span>
                          <span className={`badge-sm ${
                            factor.level === 'LOW' ? 'bg-emerald-950/40 border-emerald-800/40 text-emerald-400' :
                            factor.level === 'MEDIUM' ? 'bg-amber-950/40 border-amber-800/40 text-amber-400' :
                            'bg-red-950/40 border-red-800/40 text-red-400'
                          }`}>{factor.score}/100 {factor.level}</span>
                        </div>
                        <p className="text-[9px] text-zinc-500">{factor.description}</p>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* Remediation Plans */}
              {remediationPlans.length > 0 && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="glass-panel p-4 rounded-xl">
                  <h3 className="section-header"><Layers className="h-3.5 w-3.5" />Remediation Plans ({remediationPlans.length} generated)</h3>
                  <div className="space-y-2">
                    {remediationPlans.map((plan) => {
                      const selected = activePlanId === plan.id || (activePlanId === null && plan.rank === 1);
                      return (
                        <motion.div key={plan.id} onClick={() => setActivePlanId(plan.id)} layout
                          className={`border rounded-lg p-3.5 cursor-pointer transition-all ${
                            selected ? 'border-primary bg-primary/5 shadow-sm shadow-primary/10' : 'border-zinc-800 bg-zinc-900/30 hover:bg-zinc-900/60'
                          }`}>
                          <div className="flex items-start justify-between mb-2 gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              {plan.rank === 1 && selected && (
                                <span className="text-[8px] font-mono bg-primary/20 text-primary px-1.5 py-0.5 rounded-full border border-primary/30">RECOMMENDED</span>
                              )}
                              <span className="text-[11px] font-semibold text-zinc-200">{plan.title}</span>
                              <span className={`badge-sm ${
                                plan.risk === 'LOW' ? 'bg-emerald-950/40 border-emerald-800/40 text-emerald-400' :
                                plan.risk === 'MEDIUM' ? 'bg-amber-950/40 border-amber-800/40 text-amber-400' :
                                'bg-red-950/40 border-red-800/40 text-red-400'
                              }`}>Risk: {(plan as any).risk_score || plan.risk}/100</span>
                            </div>
                            <span className="text-[8px] text-zinc-500 font-mono flex-shrink-0">{plan.estimated_downtime_minutes}min</span>
                          </div>
                          <p className="text-[10px] text-zinc-400 leading-relaxed">{plan.description}</p>
                          {plan.details.repo && selected && (
                            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                              className="bg-zinc-950/60 rounded-lg p-2.5 font-mono text-[9px] space-y-1 mt-2 overflow-hidden">
                              <p className="text-zinc-500">Repo: <span className="text-zinc-300">{plan.details.repo}</span></p>
                              <p className="text-zinc-500">File: <span className="text-zinc-300">{plan.details.file_path}</span></p>
                              <p className="text-zinc-500">Commit: <span className="text-emerald-400">{plan.details.commit_message}</span></p>
                              {plan.details.diff && (
                                <pre className="text-emerald-400/80 bg-zinc-950 p-2 rounded mt-1 overflow-x-auto text-[8px] leading-relaxed border border-zinc-800/50">
                                  <FileDiff className="h-3 w-3 inline mr-1" />
                                  {plan.details.diff}
                                </pre>
                              )}
                            </motion.div>
                          )}
                          <p className="text-[8px] text-zinc-600 font-mono mt-2">Rollback: {plan.rollback_plan}</p>
                        </motion.div>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* Execution Results */}
              {incident?.execution_results && phase === 'resolved' && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="glass-panel p-4 rounded-xl">
                  <h3 className="section-header"><CheckCircle className="h-3.5 w-3.5 text-emerald-400" />Execution Results</h3>
                  <div className="bg-emerald-950/20 border border-emerald-800/30 rounded-lg p-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {[
                        { label: 'Action', value: (incident.execution_results as any)?.action_taken || 'git_rollback' },
                        { label: 'Downtime', value: `${(incident.execution_results as any)?.downtime_seconds || 180}s` },
                        { label: 'Commit', value: (incident.execution_results as any)?.commit_hash, mono: true },
                        { label: 'Revenue Saved', value: `$${((incident.execution_results as any)?.revenue_saved || 0).toLocaleString()}` },
                      ].map((item, i) => (
                        <div key={i}>
                          <p className="text-[8px] text-emerald-500/80 font-mono uppercase tracking-wider mb-0.5">{item.label}</p>
                          <p className={`text-xs text-emerald-300 font-medium ${item.mono ? 'font-mono' : ''}`}>{String(item.value)}</p>
                        </div>
                      ))}
                    </div>
                    {(incident.execution_results as any)?.verification_method && (
                      <div className="mt-3 pt-3 border-t border-emerald-800/30">
                        <p className="text-[8px] text-emerald-500/80 font-mono uppercase tracking-wider mb-1">Verification</p>
                        <p className="text-[10px] text-emerald-400/70">{(incident.execution_results as any).verification_method}</p>
                      </div>
                    )}
                    <div className="mt-3 pt-3 border-t border-emerald-800/30 flex items-center gap-2 text-[9px]">
                      <BrainCircuit className="h-3 w-3 text-emerald-400" />
                      <span className="text-emerald-400/80 font-mono">Knowledge indexed in Enterprise Memory</span>
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CommandCenter;
