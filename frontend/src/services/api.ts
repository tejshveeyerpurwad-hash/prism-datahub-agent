import {
  Incident,
  Approval,
  AuditLog,
  DashboardSummary,
  RiskHeatPoint,
  KnowledgeMemory,
  TokenResponse,
  User,
  Organization,
  Notification,
  Rollback,
  VersionEntry,
  Webhook,
  Integration,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000') + '/api';

function getHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('prism_access_token');
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (res.status === 401) {
    localStorage.removeItem('prism_access_token');
    localStorage.removeItem('prism_refresh_token');
    localStorage.removeItem('prism_user');
    window.location.href = '/login';
    throw new Error('Session expired');
  }
  if (!res.ok) {
    const error = await res.text();
    throw new Error(error || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  // Auth
  async login(email: string, password: string): Promise<TokenResponse> {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await handleResponse<TokenResponse>(res);
    localStorage.setItem('prism_access_token', data.access_token);
    localStorage.setItem('prism_refresh_token', data.refresh_token);
    localStorage.setItem('prism_user', JSON.stringify(data.user));
    return data;
  },

  async register(email: string, username: string, password: string, fullName?: string, orgName?: string): Promise<TokenResponse> {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, username, password, full_name: fullName, organization_name: orgName }),
    });
    const data = await handleResponse<TokenResponse>(res);
    localStorage.setItem('prism_access_token', data.access_token);
    localStorage.setItem('prism_refresh_token', data.refresh_token);
    localStorage.setItem('prism_user', JSON.stringify(data.user));
    return data;
  },

  async refreshToken(): Promise<TokenResponse | null> {
    const refreshToken = localStorage.getItem('prism_refresh_token');
    if (!refreshToken) return null;
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    localStorage.setItem('prism_access_token', data.access_token);
    localStorage.setItem('prism_refresh_token', data.refresh_token);
    return data;
  },

  logout(): void {
    localStorage.removeItem('prism_access_token');
    localStorage.removeItem('prism_refresh_token');
    localStorage.removeItem('prism_user');
  },

  getCurrentUser(): User | null {
    const raw = localStorage.getItem('prism_user');
    return raw ? JSON.parse(raw) : null;
  },

  // Incidents
  async listIncidents(): Promise<Incident[]> {
    const res = await fetch(`${API_BASE}/incidents`, { headers: getHeaders() });
    return handleResponse<Incident[]>(res);
  },

  async getIncident(id: string): Promise<Incident> {
    const res = await fetch(`${API_BASE}/incidents/${id}`, { headers: getHeaders() });
    return handleResponse<Incident>(res);
  },

  async triggerIncident(urn: string, alertSource = 'Manual UI Trigger'): Promise<Incident> {
    const res = await fetch(`${API_BASE}/incidents/trigger`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ urn, alert_source: alertSource }),
    });
    return handleResponse<Incident>(res);
  },

  // Approvals
  async listApprovals(): Promise<Approval[]> {
    const res = await fetch(`${API_BASE}/approvals`, { headers: getHeaders() });
    return handleResponse<Approval[]>(res);
  },

  async decideApproval(id: string, status: 'approved' | 'rejected', comments: string, decidedBy = 'admin_user'): Promise<Approval> {
    const res = await fetch(`${API_BASE}/approvals/${id}/action`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ status, comments, decided_by: decidedBy }),
    });
    return handleResponse<Approval>(res);
  },

  // Memory
  async searchMemory(query: string, limit = 5, threshold = 0.3): Promise<KnowledgeMemory[]> {
    const res = await fetch(
      `${API_BASE}/memory/search?query=${encodeURIComponent(query)}&limit=${limit}&threshold=${threshold}`,
      { headers: getHeaders() },
    );
    return handleResponse<KnowledgeMemory[]>(res);
  },

  async createMemory(payload: { urn?: string; topic: string; content: string }): Promise<KnowledgeMemory> {
    const res = await fetch(`${API_BASE}/memory/learn`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    return handleResponse<KnowledgeMemory>(res);
  },

  // Lineage Graph
  async getLineage(urn: string): Promise<{ nodes: unknown[]; links: unknown[] }> {
    const res = await fetch(`${API_BASE}/graph/lineage?urn=${encodeURIComponent(urn)}`, { headers: getHeaders() });
    return handleResponse(res);
  },

  // Dashboard
  async getDashboardSummary(): Promise<DashboardSummary> {
    const res = await fetch(`${API_BASE}/dashboard/summary`, { headers: getHeaders() });
    return handleResponse<DashboardSummary>(res);
  },

  async getRiskHeatmap(): Promise<RiskHeatPoint[]> {
    const res = await fetch(`${API_BASE}/dashboard/risk-heatmap`, { headers: getHeaders() });
    return handleResponse<RiskHeatPoint[]>(res);
  },

  async getAudits(): Promise<AuditLog[]> {
    const res = await fetch(`${API_BASE}/dashboard/audits`, { headers: getHeaders() });
    return handleResponse<AuditLog[]>(res);
  },

  // Notifications
  async listNotifications(unreadOnly = false): Promise<Notification[]> {
    const url = `${API_BASE}/notifications?unread_only=${unreadOnly}`;
    const res = await fetch(url, { headers: getHeaders() });
    return handleResponse<Notification[]>(res);
  },

  async getUnreadCount(): Promise<number> {
    const res = await fetch(`${API_BASE}/notifications/unread-count`, { headers: getHeaders() });
    const data = await handleResponse<{ unread_count: number }>(res);
    return data.unread_count;
  },

  async markNotificationRead(id: string): Promise<void> {
    await fetch(`${API_BASE}/notifications/${id}/read`, { method: 'POST', headers: getHeaders() });
  },

  async markAllNotificationsRead(): Promise<void> {
    await fetch(`${API_BASE}/notifications/read-all`, { method: 'POST', headers: getHeaders() });
  },

  // Organizations
  async listOrganizations(): Promise<Organization[]> {
    const res = await fetch(`${API_BASE}/organizations`, { headers: getHeaders() });
    return handleResponse<Organization[]>(res);
  },

  async getOrganization(id: string): Promise<Organization> {
    const res = await fetch(`${API_BASE}/organizations/${id}`, { headers: getHeaders() });
    return handleResponse<Organization>(res);
  },

  async getOrganizationStats(id: string): Promise<Record<string, unknown>> {
    const res = await fetch(`${API_BASE}/organizations/${id}/stats`, { headers: getHeaders() });
    return handleResponse(res);
  },

  // Rollbacks
  async listRollbacks(status?: string): Promise<Rollback[]> {
    let url = `${API_BASE}/rollbacks`;
    if (status) url += `?status=${status}`;
    const res = await fetch(url, { headers: getHeaders() });
    return handleResponse<Rollback[]>(res);
  },

  async executeRollback(id: string): Promise<Rollback> {
    const res = await fetch(`${API_BASE}/rollbacks/${id}/execute`, { method: 'POST', headers: getHeaders() });
    return handleResponse<Rollback>(res);
  },

  async listVersions(entityType?: string, entityId?: string): Promise<VersionEntry[]> {
    let url = `${API_BASE}/rollbacks/versions`;
    const params = new URLSearchParams();
    if (entityType) params.set('entity_type', entityType);
    if (entityId) params.set('entity_id', entityId);
    const qs = params.toString();
    if (qs) url += `?${qs}`;
    const res = await fetch(url, { headers: getHeaders() });
    return handleResponse<VersionEntry[]>(res);
  },

  // Webhooks
  async listWebhooks(): Promise<Webhook[]> {
    const res = await fetch(`${API_BASE}/webhooks`, { headers: getHeaders() });
    return handleResponse<Webhook[]>(res);
  },

  async createWebhook(payload: { name: string; url: string; events: string[] }): Promise<Webhook> {
    const res = await fetch(`${API_BASE}/webhooks`, {
      method: 'POST', headers: getHeaders(), body: JSON.stringify(payload),
    });
    return handleResponse<Webhook>(res);
  },

  async testWebhook(id: string): Promise<Record<string, unknown>> {
    const res = await fetch(`${API_BASE}/webhooks/${id}/test`, { method: 'POST', headers: getHeaders() });
    return handleResponse(res);
  },

  async deleteWebhook(id: string): Promise<void> {
    await fetch(`${API_BASE}/webhooks/${id}`, { method: 'DELETE', headers: getHeaders() });
  },

  // Integrations
  async listIntegrations(): Promise<Integration[]> {
    const res = await fetch(`${API_BASE}/integrations`, { headers: getHeaders() });
    return handleResponse<Integration[]>(res);
  },

  async createIntegration(provider: string, config: Record<string, unknown>): Promise<Integration> {
    const res = await fetch(`${API_BASE}/integrations`, {
      method: 'POST', headers: getHeaders(), body: JSON.stringify({ provider, config }),
    });
    return handleResponse<Integration>(res);
  },

  async verifyIntegration(id: string): Promise<Record<string, unknown>> {
    const res = await fetch(`${API_BASE}/integrations/${id}/verify`, { method: 'POST', headers: getHeaders() });
    return handleResponse(res);
  },

  async deleteIntegration(id: string): Promise<void> {
    await fetch(`${API_BASE}/integrations/${id}`, { method: 'DELETE', headers: getHeaders() });
  },

  // Users
  async listUsers(): Promise<User[]> {
    const res = await fetch(`${API_BASE}/users`, { headers: getHeaders() });
    return handleResponse<User[]>(res);
  },

  async updateUser(id: string, data: Partial<User>): Promise<User> {
    const res = await fetch(`${API_BASE}/users/${id}`, {
      method: 'PATCH', headers: getHeaders(), body: JSON.stringify(data),
    });
    return handleResponse<User>(res);
  },
};
export default api;
