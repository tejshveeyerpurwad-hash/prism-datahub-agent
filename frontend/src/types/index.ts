export interface Anomaly {
  type: string;
  field: string;
  message: string;
}

export interface DownstreamImpact {
  urn: string;
  name: string;
  platform: string;
  impact_score: number;
  relationship_type: string;
}

export interface FailurePrediction {
  failure_probability: number;
  estimated_impact_depth: number;
  time_horizon: string;
  trigger_pipeline: string;
  narrative: string;
}

export interface RootCause {
  issue: string;
  confidence: number;
  reasoning: string;
  mitigation_ref: string;
}

export interface RepairPlan {
  id: string;
  rank: number;
  title: string;
  description: string;
  risk: string;
  action_type: string;
  details: {
    repo?: string;
    file_path?: string;
    diff?: string;
    commit_message?: string;
    sql?: string;
    pipeline_id?: string;
    target_date?: string;
  };
  rollback_plan: string;
}

export interface Incident {
  id: string;
  urn: string;
  status: string;
  severity: string;
  alert_source: string;
  description?: string;
  anomalies?: Anomaly[];
  downstream_impact?: DownstreamImpact[];
  failure_prediction?: FailurePrediction;
  root_causes?: RootCause[];
  repair_plan?: RepairPlan;
  created_at: string;
  updated_at: string;
}

export interface Approval {
  id: string;
  incident_id: string;
  agent_name: string;
  action_type: string;
  details: Record<string, any>;
  status: string;
  requested_at: string;
  decided_at?: string;
  decided_by?: string;
  comments?: string;
}

export interface AuditLog {
  id: string;
  incident_id?: string;
  action_taken: string;
  actor: string;
  details: Record<string, any>;
  previous_hash?: string;
  current_hash: string;
  created_at: string;
}

export interface DashboardSummary {
  global_health_score: number;
  active_risk_index: number;
  monthly_saved_dollars: number;
  governance_violations: number;
  incident_funnel: {
    total: number;
    resolved: number;
    pending_gatekeeper: number;
  };
}

export interface RiskHeatPoint {
  urn: string;
  name: string;
  x_failure_risk: number;
  y_usage_intensity: number;
  severity_weight: string;
}

export interface KnowledgeMemory {
  id: string;
  urn?: string;
  topic: string;
  content: string;
  similarity?: number;
  metadata_fields?: Record<string, any>;
  created_at: string;
}
