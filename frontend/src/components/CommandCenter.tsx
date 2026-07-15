import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Activity, AlertTriangle, CheckCircle, Clock, Shield,
  GitPullRequest, Loader2, Play, Database, TrendingDown, DollarSign,
  BrainCircuit, Network, FileCheck, Zap,
  Search, BarChart3, Layers,
} from 'lucide-react';
import { Incident, AgentAction, RemediationPlan, RiskFactor, DownstreamAsset } from '../types';
import { scenario } from '../services/api';
import { PrismApiError } from '../services/api';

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
  const [kpiValues] = useState({
    healthScore: 95, riskIndex: 0.12, mttr: 14.3,
    costSavings: 12450, dataTrust: 94.5, compliance: 97.2,
  });
  const timelineRef = useRef<HTMLDivElement>(null);

  const seedScenario = useCallback(async () => {
    setPhase('seeding');
    setLoading(true);
    setError('');
    try {
      const result = await scenario.seed();
      if ((result as any).status === 'exists') {
        // Already seeded, load it
        await loadScenario();
      } else {
        // Newly seeded, animate the timeline
        await loadScenario();
        animateTimeline();
      }
    } catch (err) {
      setError(err instanceof PrismApiError ? err.message : 'Failed to initialize scenario');
      setPhase('welcome');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadScenario = useCallback(async () => {
    try {
      const data = await scenario.status() as Record<string, any>;
      setScenarioData(data);
      if (data.incident) setIncident(data.incident as Incident);
      if (data.agent_actions) setAgentActions(data.agent_actions as AgentAction[]);
      if (data.remediation_plans) setRemediationPlans(data.remediation_plans as RemediationPlan[]);
      if (data.risk_assessment) setRiskAssessment(data.risk_assessment as any);

      if (data.incident?.status === 'success') {
        setPhase('resolved');
        setVisibleActions((data.agent_actions?.length || 0) + 2);
      } else if (data.incident?.status === 'pending_approval') {
        setPhase('active');
        animateTimeline();
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadScenario();
  }, [loadScenario]);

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
      if (result.status === 'resolved') {
        setPhase('resolved');
        await loadScenario();
      }
    } catch (err) {
      setError(err instanceof PrismApiError ? err.message : 'Failed to approve');
      setPhase('active');
    }
  };

  const downstreamAssets = (incident?.downstream_impact || []) as unknown as DownstreamAsset[];

  if (phase === 'welcome') {
    return (
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center p-6">
        <div className="max-w-2xl w-full text-center">
          <div className="h-16 w-16 brand-gradient rounded-2xl flex items-center justify-center glow-indigo mx-auto mb-6">
            <Zap className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-3">Enterprise Command Center</h1>
          <p className="text-sm text-zinc-400 mb-2 max-w-lg mx-auto leading-relaxed">
            Experience PRISM autonomously detecting, analyzing, and resolving a production schema drift incident
            — from anomaly detection to verified remediation — all powered by DataHub intelligence.
          </p>

          <div className="grid grid-cols-3 gap-4 my-10">
            {[
              { icon: Activity, label: 'Anomaly Detection', desc: 'DataHub schema metadata polling catches drift before pipeline failure', color: 'text-violet-400' },
              { icon: Network, label: 'Lineage Tracing', desc: 'Maps downstream blast radius across ETL, dashboards, ML models', color: 'text-indigo-400' },
              { icon: BrainCircuit, label: 'Autonomous Repair', desc: 'Generates, risks, recommends, and executes remediation with human gate', color: 'text-blue-400' },
            ].map((item, i) => {
              const Icon = item.icon;
              return (
                <div key={i} className="glass-panel p-5 rounded-xl text-left">
                  <Icon className={`h-6 w-6 ${item.color} mb-3`} />
                  <h3 className="text-xs font-semibold text-zinc-200 mb-1">{item.label}</h3>
                  <p className="text-[10px] text-zinc-500 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>

          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 mb-8 text-left">
            <h3 className="text-xs font-semibold text-zinc-300 mb-2 flex items-center space-x-2">
              <Database className="h-3.5 w-3.5 text-primary" />
              <span>Scenario: Production Schema Drift</span>
            </h3>
            <p className="text-[10px] text-zinc-500 font-mono leading-relaxed">
              A breaking schema change is detected on <span className="text-zinc-300">db.public.orders.amount</span>.
              The ETL pipeline <span className="text-zinc-300">billing_daily_aggregator</span> begins failing.
              PRISM's multi-agent system traces lineage, predicts business impact, identifies root cause,
              generates remediation plans, requests approval, executes rollback, and writes organizational memory.
            </p>
          </div>

          {error && (
            <div className="bg-red-950/40 border border-red-800/40 text-red-400 text-[11px] px-4 py-3 rounded-xl mb-6">{error}</div>
          )}

          <button
            onClick={seedScenario}
            disabled={loading}
            className="inline-flex items-center space-x-2 bg-primary hover:bg-primary/80 disabled:opacity-50 text-white font-medium text-sm px-8 py-4 rounded-xl transition-all glow-indigo"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />}
            <span>{loading ? 'Initializing PRISM Agents...' : 'Launch Enterprise Scenario Demo'}</span>
          </button>

          <p className="text-[9px] text-zinc-700 font-mono mt-4">This demo simulates a real incident using seed data. All agent actions are pre-computed from the actual PRISM agent pipeline.</p>
        </div>
      </div>
    );
  }

  if (phase === 'seeding') {
    return (
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center">
        <div className="text-center">
          <div className="h-16 w-16 brand-gradient rounded-2xl flex items-center justify-center glow-indigo mx-auto mb-4">
            <Loader2 className="h-8 w-8 text-white animate-spin" />
          </div>
          <h2 className="text-lg font-semibold text-zinc-200 mb-2">Deploying PRISM Agents</h2>
          <div className="space-y-2 text-[10px] text-zinc-500 font-mono">
            <p>Connecting to DataHub metadata graph...</p>
            <p>Initializing Observer Agent...</p>
            <p>Loading schema drift scenario...</p>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'approving') {
    return (
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center">
        <div className="text-center">
          <div className="h-16 w-16 bg-amber-950/60 border border-amber-800/60 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Loader2 className="h-8 w-8 text-amber-400 animate-spin" />
          </div>
          <h2 className="text-lg font-semibold text-zinc-200 mb-2">Executing Safe Rollback</h2>
          <div className="space-y-2 text-[10px] text-zinc-500 font-mono">
            <p>Reverting <span className="text-zinc-400">orders_api@v2.14.3</span>...</p>
            <p>Restoring <span className="text-zinc-400">amount</span> column type...</p>
            <p>Verifying schema assertion via DataHub...</p>
            <p>Writing organizational knowledge...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Phase banner */}
      {phase === 'resolved' && (
        <div className="bg-emerald-950/40 border border-emerald-800/40 rounded-xl p-4 flex items-center space-x-3">
          <CheckCircle className="h-5 w-5 text-emerald-400 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-xs text-emerald-300 font-medium">Incident Resolved Autonomously</p>
            <p className="text-[10px] text-emerald-500/80 font-mono mt-0.5">
              Schema drift on db.public.orders was detected, analyzed, and repaired in 3.1 minutes.
              Organizational knowledge written to PRISM Enterprise Memory.
            </p>
          </div>
        </div>
      )}

      {/* Executive KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Enterprise Health', value: `${kpiValues.healthScore}%`, icon: Shield, color: 'emerald' },
          { label: 'MTTR', value: `${kpiValues.mttr}m`, icon: Clock, color: 'emerald' },
          { label: 'Cost Savings', value: `$${(kpiValues.costSavings).toLocaleString()}`, icon: DollarSign, color: 'indigo' },
          { label: 'Data Trust', value: `${kpiValues.dataTrust}%`, icon: FileCheck, color: 'emerald' },
          { label: 'Compliance', value: `${kpiValues.compliance}%`, icon: Shield, color: 'emerald' },
        ].map((card, i) => {
          const Icon = card.icon;
          const cls = card.color === 'emerald' ? 'bg-emerald-950/60 border-emerald-800/60 text-emerald-400' : 'bg-indigo-950/60 border-indigo-800/60 text-indigo-400';
          return (
            <div key={i} className="glass-panel p-4 rounded-xl">
              <div className="flex items-center space-x-3 mb-2">
                <div className={`h-8 w-8 border rounded-lg flex items-center justify-center ${cls}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <span className="text-[9px] text-zinc-500 uppercase tracking-wider">{card.label}</span>
              </div>
              <span className="text-xl font-bold font-mono text-zinc-100">{card.value}</span>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Activity Timeline */}
        <div className="lg:col-span-1 glass-panel rounded-xl overflow-hidden flex flex-col max-h-[600px]">
          <div className="p-4 border-b border-zinc-800/60 bg-zinc-900/30 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Activity className="h-4 w-4 text-primary" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Agent Activity Timeline</h3>
            </div>
            <span className="text-[9px] text-zinc-600 font-mono">{agentActions.length} steps</span>
          </div>

          <div ref={timelineRef} className="flex-1 overflow-y-auto p-3 space-y-1">
            {agentActions.slice(0, visibleActions).map((action, i) => {
              const severityColors: Record<string, string> = {
                critical: 'border-l-red-500 bg-red-950/20',
                high: 'border-l-orange-500 bg-orange-950/20',
                warning: 'border-l-amber-500 bg-amber-950/20',
                info: 'border-l-blue-500 bg-blue-950/10',
                success: 'border-l-emerald-500 bg-emerald-950/10',
              };
              const IconMap: Record<string, any> = {
                schema_change_detected: Activity,
                downstream_impact_mapped: Network,
                business_impact_estimated: TrendingDown,
                root_cause_identified: Search,
                remediation_plans_generated: Layers,
                compliance_check_passed: FileCheck,
                cost_impact_calculated: DollarSign,
                repair_recommended: BarChart3,
                approval_requested: GitPullRequest,
                repair_verified: CheckCircle,
                organizational_memory_written: BrainCircuit,
              };
              const Icon = IconMap[action.action_taken] || Activity;
              const borderCls = severityColors[action.details?.severity] || severityColors.info;

              return (
                <div
                  key={action.id || i}
                  className={`border-l-2 pl-3 py-2.5 rounded-r-lg transition-all duration-300 ${borderCls} animate-in`}
                  style={{ animationDelay: `${i * 100}ms` }}
                >
                  <div className="flex items-start space-x-2.5">
                    <div className="mt-0.5">
                      <Icon className="h-3.5 w-3.5 text-zinc-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-1.5 mb-0.5">
                        <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-wider">{action.details?.agent || action.actor}</span>
                        {action.details?.duration_ms && (
                          <span className="text-[8px] text-zinc-700 font-mono">({action.details.duration_ms}ms)</span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-200 font-medium leading-snug">{action.details?.summary || action.action_taken}</p>
                      <p className="text-[9px] text-zinc-500 mt-0.5 leading-relaxed line-clamp-2">{action.details?.detail}</p>
                    </div>
                  </div>
                </div>
              );
            })}
            {visibleActions < agentActions.length && (
              <div className="text-center py-3">
                <Loader2 className="h-4 w-4 animate-spin text-primary mx-auto" />
              </div>
            )}
          </div>
        </div>

        {/* Center: Incident Detail + Plans */}
        <div className="lg:col-span-2 space-y-4">
          {/* Incident Header */}
          {incident && (
            <div className="glass-panel p-5 rounded-xl">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <div className="flex items-center space-x-2 mb-1">
                    <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full border ${
                      incident.severity === 'critical' ? 'bg-red-950/60 border-red-800/60 text-red-400' : 'bg-amber-950/60 border-amber-800/60 text-amber-400'
                    }`}>
                      {incident.severity.toUpperCase()}
                    </span>
                    <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full border ${
                      incident.status === 'success' ? 'bg-emerald-950/60 border-emerald-800/60 text-emerald-400' : 'bg-amber-950/60 border-amber-800/60 text-amber-400'
                    }`}>
                      {incident.status.replace('_', ' ').toUpperCase()}
                    </span>
                    <span className="text-[9px] text-zinc-600 font-mono">{incident.urn}</span>
                  </div>
                  <h2 className="text-base font-semibold text-zinc-100 mt-1">
                    {scenarioData?.scenario?.title || 'Production Schema Drift'}
                  </h2>
                  <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed max-w-xl">
                    {scenarioData?.scenario?.summary || incident.description}
                  </p>
                </div>
                {phase === 'active' && (
                  <button
                    onClick={handleApprove}
                    className="flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium px-4 py-2.5 rounded-lg transition-all flex-shrink-0"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    <span>Approve & Execute</span>
                  </button>
                )}
              </div>

              {/* Anomaly Details */}
              {incident.anomalies && incident.anomalies.length > 0 && (
                <div className="bg-red-950/20 border border-red-800/30 rounded-lg p-3 mb-4">
                  <div className="flex items-center space-x-2 mb-1">
                    <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-red-400">Detected Anomaly</span>
                  </div>
                  {(incident.anomalies as any[]).map((anomaly, i) => (
                    <div key={i} className="text-[10px] text-red-300 font-mono">
                      Schema drift on <span className="text-red-200 font-semibold">{anomaly.field}</span>:
                      {anomaly.previous_type} → {anomaly.current_type}
                      &nbsp;(confidence: {(anomaly.confidence * 100).toFixed(0)}%)
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Root Cause */}
          {incident?.root_causes && (incident.root_causes as any[]).length > 0 && (
            <div className="glass-panel p-4 rounded-xl">
              <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-3 flex items-center space-x-2">
                <Search className="h-3.5 w-3.5" />
                <span>Root Cause Analysis</span>
              </h3>
              {(incident.root_causes as any[]).map((rc, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <span className="text-[11px] text-red-400 font-semibold">{rc.issue}</span>
                    <span className="text-[9px] font-mono bg-zinc-800 px-1.5 py-0.5 rounded text-zinc-400">
                      {(rc.confidence * 100).toFixed(0)}% confidence
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-400 leading-relaxed">{rc.reasoning}</p>
                  <p className="text-[9px] text-zinc-500 font-mono">Source: {rc.source} | Mitigation: {rc.mitigation_ref}</p>
                </div>
              ))}
            </div>
          )}

          {/* Downstream Impact */}
          {downstreamAssets.length > 0 && (
            <div className="glass-panel p-4 rounded-xl">
              <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-3 flex items-center space-x-2">
                <Network className="h-3.5 w-3.5" />
                <span>Downstream Impact ({downstreamAssets.length} assets)</span>
              </h3>
              <div className="space-y-2">
                {downstreamAssets.map((asset, i) => (
                  <div key={i} className="flex items-center space-x-3 bg-zinc-900/40 border border-zinc-800/40 rounded-lg p-3">
                    <div className={`h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                      asset.status === 'failing' ? 'bg-red-950/60 border border-red-800/40 text-red-400' :
                      asset.status === 'stale_data' ? 'bg-amber-950/60 border border-amber-800/40 text-amber-400' :
                      'bg-zinc-800/60 border border-zinc-700/40 text-zinc-400'
                    }`}>
                      {asset.type === 'ML Model' ? <BrainCircuit className="h-4 w-4" /> :
                       asset.type === 'Looker Dashboard' ? <BarChart3 className="h-4 w-4" /> :
                       <Database className="h-4 w-4" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <span className="text-[11px] text-zinc-200 font-medium">{asset.name}</span>
                        <span className="text-[8px] font-mono px-1.5 py-0.5 rounded-full border ${
                          asset.status === 'failing' ? 'bg-red-950/40 border-red-800/40 text-red-400' :
                          asset.status === 'stale_data' ? 'bg-amber-950/40 border-amber-800/40 text-amber-400' :
                          'bg-zinc-800/40 border-zinc-700/40 text-zinc-500'
                        }">{asset.status.replace('_', ' ')}</span>
                      </div>
                      <p className="text-[9px] text-zinc-500 mt-0.5">{asset.description}</p>
                      <div className="flex items-center space-x-2 mt-1 text-[8px] text-zinc-600 font-mono">
                        <span>{asset.type}</span>
                        <span>·</span>
                        <span>{asset.platform}</span>
                        <span>·</span>
                        <span>Owner: {asset.owner}</span>
                        <span>·</span>
                        <span>Impact: {(asset.impact_score * 100).toFixed(0)}%</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Risk Assessment */}
          {riskAssessment && (
            <div className="glass-panel p-4 rounded-xl">
              <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-3 flex items-center space-x-2">
                <Shield className="h-3.5 w-3.5" />
                <span>Risk Assessment — Score: {riskAssessment.overall_risk_score}/100 ({riskAssessment.overall_risk_level})</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {riskAssessment.factors.map((factor, i) => (
                  <div key={i} className="bg-zinc-900/40 border border-zinc-800/40 rounded-lg p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] text-zinc-300 font-medium">{factor.name}</span>
                      <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded border ${
                        factor.level === 'LOW' ? 'bg-emerald-950/40 border-emerald-800/40 text-emerald-400' :
                        factor.level === 'MEDIUM' ? 'bg-amber-950/40 border-amber-800/40 text-amber-400' :
                        'bg-red-950/40 border-red-800/40 text-red-400'
                      }`}>{factor.score}/100 {factor.level}</span>
                    </div>
                    <p className="text-[9px] text-zinc-500">{factor.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Remediation Plans */}
          {remediationPlans.length > 0 && (
            <div className="glass-panel p-4 rounded-xl">
              <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-3 flex items-center space-x-2">
                <Layers className="h-3.5 w-3.5" />
                <span>Remediation Plans ({remediationPlans.length} generated)</span>
              </h3>
              <div className="space-y-2">
                {remediationPlans.map((plan) => {
                  const selected = activePlanId === plan.id || (activePlanId === null && plan.rank === 1);
                  const riskColors: Record<string, string> = {
                    low: 'bg-emerald-950/40 border-emerald-800/40 text-emerald-400',
                    medium: 'bg-amber-950/40 border-amber-800/40 text-amber-400',
                    high: 'bg-red-950/40 border-red-800/40 text-red-400',
                  };
                  return (
                    <div
                      key={plan.id}
                      onClick={() => setActivePlanId(plan.id)}
                      className={`border rounded-lg p-3.5 cursor-pointer transition-all ${
                        selected
                          ? 'border-primary bg-primary/5'
                          : 'border-zinc-800 bg-zinc-900/30 hover:bg-zinc-900/60'
                      }`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center space-x-2">
                          {plan.rank === 1 && selected && (
                            <span className="text-[8px] font-mono bg-primary/20 text-primary px-1.5 py-0.5 rounded-full border border-primary/30">
                              RECOMMENDED
                            </span>
                          )}
                          <span className="text-[11px] font-semibold text-zinc-200">{plan.title}</span>
                          <span className={`text-[8px] font-mono px-1.5 py-0.5 rounded-full border ${riskColors[plan.risk] || riskColors.low}`}>
                            Risk: {plan.risk_score}/100
                          </span>
                        </div>
                        <span className="text-[9px] text-zinc-500 font-mono">{plan.estimated_downtime_minutes}min downtime</span>
                      </div>
                      <p className="text-[10px] text-zinc-400 leading-relaxed mb-2">{plan.description}</p>
                      {plan.details.repo && selected && (
                        <div className="bg-zinc-950/60 rounded-lg p-2.5 font-mono text-[9px] space-y-1 mt-2">
                          <p className="text-zinc-500">Repo: <span className="text-zinc-300">{plan.details.repo}</span></p>
                          <p className="text-zinc-500">File: <span className="text-zinc-300">{plan.details.file_path}</span></p>
                          <p className="text-zinc-500">Commit: <span className="text-emerald-400">{plan.details.commit_message}</span></p>
                          {plan.details.diff && (
                            <pre className="text-emerald-400/80 bg-zinc-950 p-2 rounded mt-1 overflow-x-auto text-[8px] leading-relaxed">{plan.details.diff}</pre>
                          )}
                        </div>
                      )}
                      <p className="text-[8px] text-zinc-600 font-mono mt-2">Rollback: {plan.rollback_plan}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Execution Results (resolved) */}
          {incident?.execution_results && phase === 'resolved' && (
            <div className="glass-panel p-4 rounded-xl">
              <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-3 flex items-center space-x-2">
                <CheckCircle className="h-3.5 w-3.5 text-emerald-400" />
                <span>Execution Results</span>
              </h3>
              <div className="bg-emerald-950/20 border border-emerald-800/30 rounded-lg p-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[9px] text-emerald-500/80 font-mono uppercase tracking-wider">Action</p>
                    <p className="text-xs text-emerald-300 font-medium">{(incident.execution_results as any)?.action_taken || 'git_rollback'}</p>
                  </div>
                  <div>
                    <p className="text-[9px] text-emerald-500/80 font-mono uppercase tracking-wider">Downtime</p>
                    <p className="text-xs text-emerald-300 font-medium">{(incident.execution_results as any)?.downtime_seconds || 187}s</p>
                  </div>
                  <div>
                    <p className="text-[9px] text-emerald-500/80 font-mono uppercase tracking-wider">Commit</p>
                    <p className="text-xs text-emerald-300 font-medium font-mono">{(incident.execution_results as any)?.commit_hash}</p>
                  </div>
                  <div>
                    <p className="text-[9px] text-emerald-500/80 font-mono uppercase tracking-wider">Verified</p>
                    <p className="text-xs text-emerald-300 font-medium">{(incident.execution_results as any)?.verified ? 'Yes ✓' : 'Pending'}</p>
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-emerald-800/30">
                  <p className="text-[9px] text-emerald-500/80 font-mono uppercase tracking-wider mb-1">Verification</p>
                  <p className="text-[10px] text-emerald-400/70">{(incident.execution_results as any)?.verification_method}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CommandCenter;
