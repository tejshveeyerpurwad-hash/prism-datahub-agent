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
  data_trust_score: number;
  compliance_score: number;
  mttr_minutes: number;
  trailing_incidents_7d: number;
  total_incidents: number;
  resolved_incidents: number;
  failed_incidents: number;
  investigating_incidents: number;
  pending_approval_count: number;
  incident_funnel: {
    total: number;
    resolved: number;
    failed: number;
    investigating: number;
    pending_gatekeeper: number;
  };
}

export interface RiskHeatPoint {
  urn: string;
  name: string;
  x_failure_risk: number;
  y_usage_intensity: number;
  severity_weight: string;
  status?: string;
  risk_score?: number;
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
  email_verified: boolean;
  sso_provider: string | null;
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
  request_id?: string;
}

export interface ApiError {
  error: boolean;
  message: string;
  code: string;
  request_id: string;
  details: Record<string, unknown>;
}

export interface PasswordStrength {
  score: number;
  label: string;
  errors: string[];
}

export interface PaginatedResponse<T> {
  total: number;
  limit: number;
  offset: number;
  data: T[];
}

export interface SessionValidation {
  valid: boolean;
  message?: string;
  user_id?: string;
  role?: string;
  session_age_seconds?: number;
  expires_at?: string;
}

export type PageType = 'login' | 'register' | 'forgot-password' | 'reset-password' | 'verify-email';

export interface AgentAction {
  id: string;
  incident_id: string;
  action_taken: string;
  actor: string;
  details: {
    agent: string;
    summary: string;
    detail: string;
    duration_ms: number;
    severity: string;
    step: number;
    total_steps: number;
  };
  created_at: string;
}

export interface RemediationPlan {
  id: string;
  rank: number;
  title: string;
  description: string;
  risk: string;
  risk_score: number;
  action_type: string;
  estimated_downtime_minutes: number;
  rollback_plan: string;
  details: {
    repo?: string;
    file_path?: string;
    diff?: string;
    commit_message?: string;
  };
}

export interface RiskFactor {
  name: string;
  score: number;
  level: string;
  description: string;
}

export interface RiskAssessment {
  overall_risk_score: number;
  overall_risk_level: string;
  factors: RiskFactor[];
  policy_violations: string[];
  compliance_status: string;
}

export interface ScenarioData {
  status: string;
  incident?: Incident;
  approvals?: Approval[];
  agent_actions?: AgentAction[];
  remediation_plans?: RemediationPlan[];
  risk_assessment?: RiskAssessment;
  scenario?: {
    title: string;
    summary: string;
  };
}

export interface DownstreamAsset {
  urn: string;
  name: string;
  type: string;
  platform: string;
  impact_score: number;
  status: string;
  relationship_type: string;
  description: string;
  owner: string;
  team: string;
}
