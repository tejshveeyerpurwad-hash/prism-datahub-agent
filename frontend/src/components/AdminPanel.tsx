import React, { useState, useEffect } from 'react';
import {
  Users, Webhook, Link, Plus, Loader2, CheckCircle, XCircle
} from 'lucide-react';
import { Organization, Webhook as WebhookType, Integration } from '../types';
import { api } from '../services/api';

export const AdminPanel: React.FC = () => {
  const [tab, setTab] = useState<'org' | 'webhooks' | 'integrations'>('org');
  const [org, setOrg] = useState<Organization | null>(null);
  const [webhooks, setWebhooks] = useState<WebhookType[]>([]);
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [loading, setLoading] = useState(true);

  const [newWebhook, setNewWebhook] = useState({ name: '', url: '', events: '' });
  const [newIntegration, setNewIntegration] = useState({ provider: 'slack', config: '' });

  const loadData = async () => {
    setLoading(true);
    try {
      const [orgs, wh, ints] = await Promise.all([
        api.listOrganizations().catch(() => []),
        api.listWebhooks().catch(() => []),
        api.listIntegrations().catch(() => []),
      ]);
      if (Array.isArray(orgs)) { setOrg(orgs[0] || null); } else if (orgs.data && orgs.data.length > 0) { setOrg(orgs.data[0]); }
      if (Array.isArray(wh)) { setWebhooks(wh); } else if (wh.data) { setWebhooks(wh.data); }
      setIntegrations(ints);
    } catch { /* ignore */ }
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWebhook.name || !newWebhook.url || !newWebhook.events) return;
    await api.createWebhook({
      name: newWebhook.name,
      url: newWebhook.url,
      events: newWebhook.events.split(',').map(s => s.trim()),
    });
    setNewWebhook({ name: '', url: '', events: '' });
    loadData();
  };

  const handleCreateIntegration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIntegration.config) return;
    let config: Record<string, unknown>;
    try { config = JSON.parse(newIntegration.config); } catch { config = { webhook_url: newIntegration.config }; }
    await api.createIntegration(newIntegration.provider, config);
    setNewIntegration({ provider: 'slack', config: '' });
    loadData();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-1 bg-zinc-900 rounded-lg p-1 w-fit">
        {[
          { id: 'org' as const, label: 'Organization', icon: Users },
          { id: 'webhooks' as const, label: 'Webhooks', icon: Webhook },
          { id: 'integrations' as const, label: 'Integrations', icon: Link },
        ].map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center space-x-2 px-4 py-2 text-xs font-medium rounded-md transition-all ${tab === t.id ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300'}`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'org' && (
        <div className="glass-panel p-6 rounded-xl space-y-6">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Organization Settings</h3>
          {org ? (
            <div className="grid grid-cols-2 gap-4 text-xs">
              {[
                { label: 'Name', value: org.name },
                { label: 'Slug', value: org.slug },
                { label: 'Domain', value: org.domain || '—' },
                { label: 'Description', value: org.description || '—' },
                { label: 'Status', value: org.is_active ? 'Active' : 'Inactive' },
                { label: 'Created', value: new Date(org.created_at).toLocaleDateString() },
              ].map(f => (
                <div key={f.label} className="bg-zinc-900/40 border border-zinc-800/60 rounded-lg p-3">
                  <span className="text-[10px] text-zinc-500 uppercase tracking-wider font-mono">{f.label}</span>
                  <p className="text-zinc-200 mt-1 font-medium">{f.value}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-zinc-600">No organization configured. Sign up with an organization name to get started.</p>
          )}
        </div>
      )}

      {tab === 'webhooks' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-panel p-6 rounded-xl space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center space-x-2">
              <Plus className="h-3.5 w-3.5" />
              <span>New Webhook</span>
            </h3>
            <form onSubmit={handleCreateWebhook} className="space-y-3">
              <div>
                <label className="text-[10px] text-zinc-500 font-mono block mb-1">Name</label>
                <input type="text" value={newWebhook.name} onChange={e => setNewWebhook(p => ({ ...p, name: e.target.value }))}
                  placeholder="My Webhook" required
                  className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-primary" />
              </div>
              <div>
                <label className="text-[10px] text-zinc-500 font-mono block mb-1">URL</label>
                <input type="url" value={newWebhook.url} onChange={e => setNewWebhook(p => ({ ...p, url: e.target.value }))}
                  placeholder="https://hooks.example.com/events" required
                  className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-primary" />
              </div>
              <div>
                <label className="text-[10px] text-zinc-500 font-mono block mb-1">Events (comma separated)</label>
                <input type="text" value={newWebhook.events} onChange={e => setNewWebhook(p => ({ ...p, events: e.target.value }))}
                  placeholder="incident.created, incident.resolved" required
                  className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-primary" />
              </div>
              <button type="submit"
                className="w-full bg-primary hover:bg-primary/80 text-white text-xs font-medium py-2 rounded-lg transition-all">
                Create Webhook
              </button>
            </form>
          </div>

          <div className="glass-panel rounded-xl overflow-hidden">
            <div className="p-4 border-b border-zinc-800/60">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Active Webhooks ({webhooks.length})</h3>
            </div>
            <div className="divide-y divide-zinc-800/40">
              {webhooks.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-600">No webhooks configured</div>
              ) : webhooks.map(w => (
                <div key={w.id} className="p-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-medium text-zinc-200">{w.name}</span>
                    <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${w.is_active ? 'bg-emerald-950 text-emerald-400' : 'bg-zinc-900 text-zinc-500'}`}>
                      {w.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-500 font-mono truncate">{w.url}</p>
                  <div className="flex space-x-1">
                    {w.events.map(e => (
                      <span key={e} className="text-[9px] bg-zinc-900 text-zinc-400 px-1.5 py-0.5 rounded font-mono">{e}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'integrations' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-panel p-6 rounded-xl space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center space-x-2">
              <Plus className="h-3.5 w-3.5" />
              <span>New Integration</span>
            </h3>
            <form onSubmit={handleCreateIntegration} className="space-y-3">
              <div>
                <label className="text-[10px] text-zinc-500 font-mono block mb-1">Provider</label>
                <select value={newIntegration.provider} onChange={e => setNewIntegration(p => ({ ...p, provider: e.target.value }))}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-zinc-300 focus:outline-none focus:border-primary">
                  <option value="slack">Slack</option>
                  <option value="teams">Microsoft Teams</option>
                  <option value="email">Email</option>
                  <option value="github">GitHub</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-zinc-500 font-mono block mb-1">Configuration (JSON or Webhook URL)</label>
                <textarea value={newIntegration.config} onChange={e => setNewIntegration(p => ({ ...p, config: e.target.value }))}
                  placeholder='{"webhook_url": "https://hooks.slack.com/..."}'
                  rows={4}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-primary resize-none" />
              </div>
              <button type="submit"
                className="w-full bg-primary hover:bg-primary/80 text-white text-xs font-medium py-2 rounded-lg transition-all">
                Add Integration
              </button>
            </form>
          </div>

          <div className="glass-panel rounded-xl overflow-hidden">
            <div className="p-4 border-b border-zinc-800/60">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Connected Integrations ({integrations.length})</h3>
            </div>
            <div className="divide-y divide-zinc-800/40">
              {integrations.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-600">No integrations configured</div>
              ) : integrations.map(i => (
                <div key={i.id} className="p-4 flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className={`h-8 w-8 rounded-lg flex items-center justify-center text-xs font-bold ${
                      i.is_active ? 'bg-emerald-950 text-emerald-400' : 'bg-zinc-900 text-zinc-500'
                    }`}>
                      {i.provider.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-xs font-medium text-zinc-200 capitalize">{i.provider}</p>
                      <p className="text-[10px] text-zinc-500 font-mono">
                        {i.is_active ? 'Connected' : 'Disconnected'}
                        {i.verified_at ? ` · Verified ${new Date(i.verified_at).toLocaleDateString()}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    {i.is_active ? <CheckCircle className="h-4 w-4 text-emerald-500" /> : <XCircle className="h-4 w-4 text-zinc-600" />}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPanel;
