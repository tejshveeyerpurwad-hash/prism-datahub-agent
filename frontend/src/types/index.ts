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
  execution_results?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Approval {
  id: string;
  incident_id: string;
  agent_name: string;
  action_type: string;
  details: Record<string, unknown>;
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
  details: Record<string, unknown>;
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
  metadata_fields?: Record<string, unknown>;
  created_at: string;
}

export interface User {
  id: string;
  organization_id: string | null;
  email: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
  role: string;
  is_active: boolean;
  is_superuser: boolean;
  permissions: string[];
  preferences: Record<string, unknown>;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  domain: string | null;
  is_active: boolean;
  settings: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  user_id: string | null;
  organization_id: string | null;
  channel: string;
  title: string;
  message: string;
  notification_type: string;
  severity: string;
  source: string | null;
  reference_id: string | null;
  reference_type: string | null;
  is_read: boolean;
  is_archived: boolean;
  metadata: Record<string, unknown> | null;
  read_at: string | null;
  created_at: string | null;
}

export interface Rollback {
  id: string;
  incident_id: string;
  action_type: string;
  target_urn: string;
  previous_state: Record<string, unknown>;
  rollback_payload: Record<string, unknown> | null;
  status: string;
  reason: string | null;
  triggered_by: string | null;
  executed_at: string | null;
  created_at: string | null;
}

export interface VersionEntry {
  id: string;
  incident_id: string | null;
  entity_type: string;
  entity_id: string;
  version_number: number;
  change_type: string;
  previous_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  diff_summary: string | null;
  actor: string | null;
  checksum: string | null;
  created_at: string | null;
}

export interface Webhook {
  id: string;
  organization_id: string | null;
  name: string;
  url: string;
  events: string[];
  is_active: boolean;
  headers: Record<string, unknown> | null;
  retry_count: number | null;
  timeout_seconds: number | null;
  last_triggered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Integration {
  id: string;
  organization_id: string | null;
  provider: string;
  config: Record<string, unknown>;
  is_active: boolean;
  verified_at: string | null;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
}
