import { 
  Incident, 
  Approval, 
  AuditLog, 
  DashboardSummary, 
  RiskHeatPoint, 
  KnowledgeMemory 
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000') + '/api';

export const api = {
  // Incidents
  async listIncidents(): Promise<Incident[]> {
    const res = await fetch(`${API_BASE}/incidents`);
    if (!res.ok) throw new Error('Failed to fetch incidents');
    return res.json();
  },

  async getIncident(id: string): Promise<Incident> {
    const res = await fetch(`${API_BASE}/incidents/${id}`);
    if (!res.ok) throw new Error('Failed to fetch incident details');
    return res.json();
  },

  async triggerIncident(urn: string, alertSource = 'Manual UI Trigger'): Promise<Incident> {
    const res = await fetch(`${API_BASE}/incidents/trigger`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ urn, alert_source: alertSource })
    });
    if (!res.ok) throw new Error('Failed to trigger scan');
    return res.json();
  },

  // Approvals
  async listApprovals(): Promise<Approval[]> {
    const res = await fetch(`${API_BASE}/approvals`);
    if (!res.ok) throw new Error('Failed to fetch approvals');
    return res.json();
  },

  async decideApproval(
    id: string, 
    status: 'approved' | 'rejected', 
    comments: string, 
    decidedBy = 'admin_user'
  ): Promise<Approval> {
    const res = await fetch(`${API_BASE}/approvals/${id}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, comments, decided_by: decidedBy })
    });
    if (!res.ok) throw new Error('Failed to process approval action');
    return res.json();
  },

  // Memory
  async searchMemory(query: string, limit = 5, threshold = 0.3): Promise<KnowledgeMemory[]> {
    const res = await fetch(
      `${API_BASE}/memory/search?query=${encodeURIComponent(query)}&limit=${limit}&threshold=${threshold}`
    );
    if (!res.ok) throw new Error('Failed to query knowledge memory');
    return res.json();
  },

  async createMemory(payload: { urn?: string; topic: string; content: string }): Promise<KnowledgeMemory> {
    const res = await fetch(`${API_BASE}/memory/learn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('Failed to register knowledge item');
    return res.json();
  },

  // Lineage Graph
  async getLineage(urn: string): Promise<{ nodes: any[]; links: any[] }> {
    const res = await fetch(`${API_BASE}/graph/lineage?urn=${encodeURIComponent(urn)}`);
    if (!res.ok) throw new Error('Failed to query entity lineage');
    return res.json();
  },

  // Dashboard
  async getDashboardSummary(): Promise<DashboardSummary> {
    const res = await fetch(`${API_BASE}/dashboard/summary`);
    if (!res.ok) throw new Error('Failed to fetch dashboard summary');
    return res.json();
  },

  async getRiskHeatmap(): Promise<RiskHeatPoint[]> {
    const res = await fetch(`${API_BASE}/dashboard/risk-heatmap`);
    if (!res.ok) throw new Error('Failed to fetch risk heatmap data');
    return res.json();
  },

  async getAudits(): Promise<AuditLog[]> {
    const res = await fetch(`${API_BASE}/dashboard/audits`);
    if (!res.ok) throw new Error('Failed to fetch audit log trail');
    return res.json();
  }
};
export default api;
