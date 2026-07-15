import type {
  Incident, Approval, AuditLog, DashboardSummary, RiskHeatPoint,
  KnowledgeMemory, TokenResponse, User, Organization, Notification,
  Rollback, VersionEntry, Webhook, Integration, ApiError,
  PasswordStrength, PaginatedResponse, SessionValidation,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000') + '/api';
const MAX_RETRIES = 2;

class PrismApiError extends Error {
  public code: string;
  public requestId: string;
  public details: Record<string, unknown>;
  public statusCode: number;

  constructor(message: string, code: string, requestId: string, statusCode: number, details: Record<string, unknown> = {}) {
    super(message);
    this.name = 'PrismApiError';
    this.code = code;
    this.requestId = requestId;
    this.statusCode = statusCode;
    this.details = details;
  }
}

function getAccessToken(): string | null {
  return localStorage.getItem('prism_access_token');
}

function getRefreshToken(): string | null {
  return localStorage.getItem('prism_refresh_token');
}

function setTokens(access: string, refresh: string): void {
  localStorage.setItem('prism_access_token', access);
  localStorage.setItem('prism_refresh_token', refresh);
}

function clearTokens(): void {
  localStorage.removeItem('prism_access_token');
  localStorage.removeItem('prism_refresh_token');
  localStorage.removeItem('prism_user');
}

async function tryRefreshToken(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) {
      clearTokens();
      return false;
    }
    const data = await res.json();
    setTokens(data.access_token, data.refresh_token);
    localStorage.setItem('prism_user', JSON.stringify(data.user));
    return true;
  } catch {
    clearTokens();
    return false;
  }
}

async function prismFetch<T>(
  url: string,
  options: RequestInit = {},
  retries = MAX_RETRIES,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  const token = getAccessToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const requestId = crypto.randomUUID?.()?.slice(0, 12) || Date.now().toString(36);

  let attempt = 0;
  while (attempt <= retries) {
    try {
      const res = await fetch(url, { ...options, headers });

      if (res.status === 401 && token) {
        const refreshed = await tryRefreshToken();
        if (refreshed) {
          headers['Authorization'] = `Bearer ${getAccessToken()}`;
          const retryRes = await fetch(url, { ...options, headers });
          if (retryRes.ok) return retryRes.json();
          return handleError<T>(retryRes, requestId);
        }
        clearTokens();
        if (typeof window !== 'undefined' && !window.location.pathname.includes('/login') && !window.location.pathname.includes('/reset-password') && !window.location.pathname.includes('/verify-email')) {
          window.location.href = '/login';
        }
        throw new PrismApiError('Session expired. Please sign in again.', 'SESSION_EXPIRED', requestId, 401);
      }

      if (res.status === 503) {
        throw new PrismApiError(
          'PRISM services are temporarily unavailable. Please try again.',
          'SERVICE_UNAVAILABLE', requestId, 503,
        );
      }

      if (!res.ok) {
        return handleError<T>(res, requestId);
      }

      return res.json();
    } catch (err) {
      if (err instanceof PrismApiError) throw err;
      if (attempt < retries) {
        const delay = Math.min(1000 * Math.pow(2, attempt), 4000);
        await new Promise(r => setTimeout(r, delay));
        attempt++;
        continue;
      }
      throw new PrismApiError(
        'Unable to connect to PRISM services. Check your network connection and try again.',
        'NETWORK_ERROR', requestId, 0,
      );
    }
  }
  throw new PrismApiError('Request failed after retries.', 'MAX_RETRIES', requestId, 0);
}

async function handleError<T>(res: Response, requestId: string): Promise<T> {
  let errorData: Partial<ApiError> = {};
  try {
    errorData = await res.json();
  } catch {
    // ignore parse errors
  }
  const message = (errorData as ApiError)?.message || getStatusMessage(res.status);
  const code = (errorData as ApiError)?.code || `HTTP_${res.status}`;
  const rid = (errorData as ApiError)?.request_id || requestId;
  throw new PrismApiError(message, code, rid, res.status, (errorData as ApiError)?.details || {});
}

function getStatusMessage(status: number): string {
  const messages: Record<number, string> = {
    400: 'The request was invalid. Please check your input and try again.',
    401: 'Authentication required. Please sign in.',
    403: 'You do not have permission to perform this action.',
    404: 'The requested resource was not found.',
    409: 'This resource already exists.',
    422: 'Please check your input and try again.',
    429: 'Too many requests. Please wait a moment and try again.',
    500: 'PRISM encountered an error. Our team has been notified.',
    502: 'PRISM services are temporarily unavailable.',
    503: 'PRISM services are temporarily unavailable. Please try again.',
  };
  return messages[status] || `An unexpected error occurred (HTTP ${status}).`;
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export const auth = {
  async login(email: string, password: string, rememberMe = false): Promise<TokenResponse> {
    const data = await prismFetch<TokenResponse>(`${API_BASE}/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ email: email.toLowerCase().trim(), password, remember_me: rememberMe }),
    });
    setTokens(data.access_token, data.refresh_token);
    localStorage.setItem('prism_user', JSON.stringify(data.user));
    if (rememberMe) {
      localStorage.setItem('prism_remember', 'true');
    }
    return data;
  },

  async register(email: string, username: string, password: string, fullName?: string, orgName?: string): Promise<TokenResponse> {
    const data = await prismFetch<TokenResponse>(`${API_BASE}/auth/register`, {
      method: 'POST',
      body: JSON.stringify({
        email: email.toLowerCase().trim(),
        username: username.trim(),
        password,
        full_name: fullName?.trim() || null,
        organization_name: orgName?.trim() || null,
      }),
    });
    setTokens(data.access_token, data.refresh_token);
    localStorage.setItem('prism_user', JSON.stringify(data.user));
    return data;
  },

  async refreshToken(): Promise<TokenResponse | null> {
    const refreshToken = getRefreshToken();
    if (!refreshToken) return null;
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!res.ok) {
        clearTokens();
        return null;
      }
      const data = await res.json();
      setTokens(data.access_token, data.refresh_token);
      localStorage.setItem('prism_user', JSON.stringify(data.user));
      return data;
    } catch {
      return null;
    }
  },

  async logout(): Promise<void> {
    try {
      await prismFetch<void>(`${API_BASE}/auth/logout`, { method: 'POST' });
    } catch {
      // ignore
    }
    clearTokens();
  },

  getCurrentUser(): User | null {
    const raw = localStorage.getItem('prism_user');
    return raw ? JSON.parse(raw) : null;
  },

  async forgotPassword(email: string): Promise<{ status: string; message: string; request_id?: string }> {
    return prismFetch(`${API_BASE}/auth/forgot-password`, {
      method: 'POST',
      body: JSON.stringify({ email: email.toLowerCase().trim() }),
    });
  },

  async resetPassword(token: string, password: string): Promise<{ status: string; message: string }> {
    return prismFetch(`${API_BASE}/auth/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    });
  },

  async verifyEmail(token: string): Promise<{ status: string; message: string }> {
    return prismFetch(`${API_BASE}/auth/verify-email`, {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<{ status: string; message: string }> {
    return prismFetch(`${API_BASE}/auth/change-password`, {
      method: 'POST',
      body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
    });
  },

  async checkPasswordStrength(password: string): Promise<PasswordStrength> {
    return prismFetch(`${API_BASE}/auth/check-password-strength`, {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  async validateSession(): Promise<SessionValidation> {
    return prismFetch(`${API_BASE}/auth/session/validate`);
  },

  ssoUrl(provider: string): Promise<{ auth_url: string; state: string; provider: string }> {
    return prismFetch(`${API_BASE}/auth/sso/${provider}`);
  },
};

// ── API Client ────────────────────────────────────────────────────────────────

async function apiGet<T>(url: string): Promise<T> {
  return prismFetch<T>(url);
}

async function apiPost<T>(url: string, body?: unknown): Promise<T> {
  return prismFetch<T>(url, {
    method: 'POST',
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function apiPatch<T>(url: string, body: unknown): Promise<T> {
  return prismFetch<T>(url, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

async function apiDelete(url: string): Promise<void> {
  await prismFetch<void>(url, { method: 'DELETE' });
}

export const api = {
  // Incidents
  listIncidents(status?: string, severity?: string, limit = 50, offset = 0): Promise<PaginatedResponse<Incident>> {
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (status) params.set('status', status);
    if (severity) params.set('severity', severity);
    return apiGet(`${API_BASE}/incidents?${params}`);
  },

  getIncident(id: string): Promise<Incident> {
    return apiGet(`${API_BASE}/incidents/${id}`);
  },

  triggerIncident(urn: string, alertSource = 'Manual UI Trigger'): Promise<Incident> {
    return apiPost(`${API_BASE}/incidents/trigger`, { urn, alert_source: alertSource });
  },

  // Approvals
  listApprovals(status?: string, limit = 50, offset = 0): Promise<PaginatedResponse<Approval>> {
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (status) params.set('status', status);
    return apiGet(`${API_BASE}/approvals?${params}`);
  },

  decideApproval(id: string, status: 'approved' | 'rejected', comments: string, decidedBy = 'admin_user'): Promise<Approval> {
    return apiPost(`${API_BASE}/approvals/${id}/action`, { status, comments, decided_by: decidedBy });
  },

  // Memory
  searchMemory(query: string, limit = 5, threshold = 0.3): Promise<KnowledgeMemory[]> {
    return apiGet(`${API_BASE}/memory/search?query=${encodeURIComponent(query)}&limit=${limit}&threshold=${threshold}`);
  },

  createMemory(payload: { urn?: string; topic: string; content: string }): Promise<KnowledgeMemory> {
    return apiPost(`${API_BASE}/memory/learn`, payload);
  },

  // Lineage
  getLineage(urn: string): Promise<{ nodes: unknown[]; links: unknown[] }> {
    return apiGet(`${API_BASE}/graph/lineage?urn=${encodeURIComponent(urn)}`);
  },

  getEntityDetails(urn: string): Promise<Record<string, unknown>> {
    return apiGet(`${API_BASE}/graph/entities?urn=${encodeURIComponent(urn)}`);
  },

  // Dashboard
  getDashboardSummary(): Promise<DashboardSummary> {
    return apiGet(`${API_BASE}/dashboard/summary`);
  },

  getRiskHeatmap(limit = 50): Promise<RiskHeatPoint[]> {
    return apiGet(`${API_BASE}/dashboard/risk-heatmap?limit=${limit}`);
  },

  getAudits(limit = 25, offset = 0): Promise<{ total: number; limit: number; offset: number; data: AuditLog[] }> {
    return apiGet(`${API_BASE}/dashboard/audits?limit=${limit}&offset=${offset}`);
  },

  // Notifications
  listNotifications(unreadOnly = false, limit = 50, offset = 0): Promise<PaginatedResponse<Notification>> {
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset), unread_only: String(unreadOnly) });
    return apiGet(`${API_BASE}/notifications?${params}`);
  },

  getUnreadCount(): Promise<{ unread_count: number }> {
    return apiGet(`${API_BASE}/notifications/unread-count`);
  },

  markNotificationRead(id: string): Promise<void> {
    return apiPost(`${API_BASE}/notifications/${id}/read`);
  },

  markAllNotificationsRead(): Promise<void> {
    return apiPost(`${API_BASE}/notifications/read-all`);
  },

  // Organizations
  listOrganizations(limit = 50, offset = 0): Promise<PaginatedResponse<Organization>> {
    return apiGet(`${API_BASE}/organizations?limit=${limit}&offset=${offset}`);
  },

  getOrganization(id: string): Promise<Organization> {
    return apiGet(`${API_BASE}/organizations/${id}`);
  },

  getOrganizationStats(id: string): Promise<Record<string, unknown>> {
    return apiGet(`${API_BASE}/organizations/${id}/stats`);
  },

  // Rollbacks
  listRollbacks(status?: string, limit = 50, offset = 0): Promise<PaginatedResponse<Rollback>> {
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (status) params.set('status', status);
    return apiGet(`${API_BASE}/rollbacks?${params}`);
  },

  executeRollback(id: string): Promise<Rollback> {
    return apiPost(`${API_BASE}/rollbacks/${id}/execute`);
  },

  listVersions(entityType?: string, entityId?: string, limit = 50, offset = 0): Promise<PaginatedResponse<VersionEntry>> {
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (entityType) params.set('entity_type', entityType);
    if (entityId) params.set('entity_id', entityId);
    return apiGet(`${API_BASE}/rollbacks/versions?${params}`);
  },

  // Webhooks
  listWebhooks(limit = 50, offset = 0): Promise<PaginatedResponse<Webhook>> {
    return apiGet(`${API_BASE}/webhooks?limit=${limit}&offset=${offset}`);
  },

  createWebhook(payload: { name: string; url: string; events: string[] }): Promise<Webhook> {
    return apiPost(`${API_BASE}/webhooks`, payload);
  },

  testWebhook(id: string): Promise<Record<string, unknown>> {
    return apiPost(`${API_BASE}/webhooks/${id}/test`);
  },

  deleteWebhook(id: string): Promise<void> {
    return apiDelete(`${API_BASE}/webhooks/${id}`);
  },

  getWebhookEvents(): Promise<{ events: string[] }> {
    return apiGet(`${API_BASE}/webhooks/events`);
  },

  // Integrations
  listIntegrations(): Promise<Integration[]> {
    return apiGet(`${API_BASE}/integrations`);
  },

  createIntegration(provider: string, config: Record<string, unknown>): Promise<Integration> {
    return apiPost(`${API_BASE}/integrations`, { provider, config });
  },

  verifyIntegration(id: string): Promise<Record<string, unknown>> {
    return apiPost(`${API_BASE}/integrations/${id}/verify`);
  },

  deleteIntegration(id: string): Promise<void> {
    return apiDelete(`${API_BASE}/integrations/${id}`);
  },

  // Users
  listUsers(limit = 50, offset = 0): Promise<PaginatedResponse<User>> {
    return apiGet(`${API_BASE}/users?limit=${limit}&offset=${offset}`);
  },

  updateUser(id: string, data: Partial<User>): Promise<User> {
    return apiPatch(`${API_BASE}/users/${id}`, data);
  },

  deleteUser(id: string): Promise<void> {
    return apiDelete(`${API_BASE}/users/${id}`);
  },
};

// ── Scenario ─────────────────────────────────────────────────────────────────

export const scenario = {
  async seed(): Promise<Record<string, unknown>> {
    return apiPost(`${API_BASE}/scenario/seed-scenario`);
  },

  async status(): Promise<Record<string, unknown>> {
    return apiGet(`${API_BASE}/scenario/scenario-status`);
  },

  async approve(incidentId: string): Promise<Record<string, unknown>> {
    return apiPost(`${API_BASE}/scenario/approve-scenario/${incidentId}`);
  },
};

export { PrismApiError, prismFetch };
export default api;
