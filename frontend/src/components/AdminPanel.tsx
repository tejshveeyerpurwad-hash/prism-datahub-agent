import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, Webhook, Link, Plus, Loader2, CheckCircle, XCircle } from 'lucide-react';
import { Organization, Webhook as WebhookType, Integration } from '../types';
import { api } from '../services/api';

type Tab = 'org' | 'webhooks' | 'integrations';

const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'org', label: 'Organization', icon: <Users className="h-3.5 w-3.5" /> },
  { id: 'webhooks', label: 'Webhooks', icon: <Webhook className="h-3.5 w-3.5" /> },
  { id: 'integrations', label: 'Integrations', icon: <Link className="h-3.5 w-3.5" /> },
];

export const AdminPanel: React.FC = () => {
  const [tab, setTab] = useState<Tab>('org');
  const [org, setOrg] = useState<Organization | null>(null);
  const [webhooks, setWebhooks] = useState<WebhookType[]>([]);
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [loading, setLoading] = useState(true);
  const [newWebhook, setNewWebhook] = useState({ name: '', url: '', events: '' });
  const [newIntegration, setNewIntegration] = useState({ provider: 'slack', config: '' });
  const [creating, setCreating] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [orgs, wh, ints] = await Promise.all([
        api.listOrganizations().catch(() => ({ data: [] as Organization[] })),
        api.listWebhooks().catch(() => ({ data: [] as WebhookType[] })),
        api.listIntegrations().catch(() => [] as Integration[]),
      ]);
      setOrg(orgs.data?.[0] || null);
      setWebhooks(wh.data || []);
      setIntegrations(ints);
    } catch { /* ignore */ }
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  const createWebhook = async () => {
    if (!newWebhook.name || !newWebhook.url) return;
    setCreating(true);
    try {
      await api.createWebhook({ name: newWebhook.name, url: newWebhook.url, events: newWebhook.events.split(',').map(s => s.trim()) });
      setNewWebhook({ name: '', url: '', events: '' });
      await loadData();
    } catch { /* ignore */ }
    setCreating(false);
  };

  const createIntegration = async () => {
    if (!newIntegration.provider || !newIntegration.config) return;
    setCreating(true);
    try {
      await api.createIntegration(newIntegration.provider, JSON.parse(newIntegration.config));
      setNewIntegration({ provider: 'slack', config: '' });
      await loadData();
    } catch { /* ignore */ }
    setCreating(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <h2 className="text-lg font-semibold text-zinc-100 flex items-center gap-2.5">
        <Users className="h-5 w-5 text-primary" />
        Admin Settings
      </h2>

      <div className="glass-panel p-1.5 rounded-xl flex gap-1">
        {tabs.map(t => (
          <motion.button key={t.id} onClick={() => setTab(t.id)} whileTap={{ scale: 0.97 }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-[10px] font-medium font-mono transition-all ${
              tab === t.id ? 'bg-primary/20 text-primary border border-primary/30' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/40'
            }`}>
            {t.icon} {t.label}
          </motion.button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {tab === 'org' && (
          <motion.div key="org" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            {org ? (
              <div className="glass-panel p-5 rounded-xl">
                <h3 className="text-xs font-semibold text-zinc-200 mb-3">{org.name}</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[9px] text-zinc-500 uppercase font-mono tracking-wider mb-0.5">Slug</p>
                    <p className="text-[11px] text-zinc-300 font-mono">{org.slug}</p>
                  </div>
                  {org.domain && (
                    <div>
                      <p className="text-[9px] text-zinc-500 uppercase font-mono tracking-wider mb-0.5">Domain</p>
                      <p className="text-[11px] text-zinc-300 font-mono">{org.domain}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-[9px] text-zinc-500 uppercase font-mono tracking-wider mb-0.5">Active</p>
                    <p className={`text-[11px] font-mono ${org.is_active ? 'text-emerald-400' : 'text-zinc-500'}`}>{org.is_active ? 'Yes' : 'No'}</p>
                  </div>
                  <div>
                    <p className="text-[9px] text-zinc-500 uppercase font-mono tracking-wider mb-0.5">Created</p>
                    <p className="text-[11px] text-zinc-300 font-mono">{new Date(org.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
                {org.description && <p className="text-[11px] text-zinc-500 mt-3">{org.description}</p>}
              </div>
            ) : (
              <div className="glass-panel p-8 rounded-xl text-center">
                <Users className="h-8 w-8 text-zinc-700 mx-auto mb-3" />
                <p className="text-xs text-zinc-500">No organization configured yet.</p>
              </div>
            )}
          </motion.div>
        )}

        {tab === 'webhooks' && (
          <motion.div key="webhooks" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            <div className="glass-panel p-4 rounded-xl">
              <h4 className="text-[9px] text-primary uppercase tracking-wider font-mono mb-3 flex items-center gap-1.5">
                <Plus className="h-3 w-3" /> New Webhook
              </h4>
              <div className="grid grid-cols-3 gap-3 mb-3">
                <input type="text" value={newWebhook.name} onChange={e => setNewWebhook(p => ({ ...p, name: e.target.value }))}
                  className="input-field text-xs" placeholder="Name" />
                <input type="text" value={newWebhook.url} onChange={e => setNewWebhook(p => ({ ...p, url: e.target.value }))}
                  className="input-field text-xs" placeholder="https://hooks.example.com/..." />
                <input type="text" value={newWebhook.events} onChange={e => setNewWebhook(p => ({ ...p, events: e.target.value }))}
                  className="input-field text-xs" placeholder="incident.created,incident.resolved" />
              </div>
              <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                onClick={createWebhook} disabled={creating || !newWebhook.name || !newWebhook.url}
                className="btn-primary text-[10px] flex items-center gap-1.5">
                {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Webhook className="h-3.5 w-3.5" />}
                Add Webhook
              </motion.button>
            </div>
            <div className="glass-panel p-5 rounded-xl">
              <h4 className="text-[9px] text-zinc-500 uppercase tracking-wider font-mono mb-3">Configured Webhooks</h4>
              {webhooks.length === 0 ? (
                <p className="text-[11px] text-zinc-600 font-mono text-center py-4">No webhooks configured.</p>
              ) : (
                <div className="space-y-2">
                  {webhooks.map((w, i) => (
                    <div key={w.id || i} className="flex items-center justify-between bg-zinc-900/30 border border-zinc-800/30 rounded-lg p-3">
                      <div className="min-w-0 flex-1">
                        <span className="text-xs text-zinc-300 font-medium">{w.name}</span>
                        <p className="text-[9px] text-zinc-600 font-mono truncate">{w.url}</p>
                        <p className="text-[9px] text-zinc-600 font-mono">{w.events?.join(', ')}</p>
                      </div>
                      <span className={`flex items-center gap-1 text-[9px] font-mono ${w.is_active ? 'text-emerald-400' : 'text-zinc-600'}`}>
                        {w.is_active ? <CheckCircle className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                        {w.is_active ? 'Active' : 'Disabled'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {tab === 'integrations' && (
          <motion.div key="integrations" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            <div className="glass-panel p-4 rounded-xl">
              <h4 className="text-[9px] text-primary uppercase tracking-wider font-mono mb-3 flex items-center gap-1.5">
                <Plus className="h-3 w-3" /> New Integration
              </h4>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <select value={newIntegration.provider} onChange={e => setNewIntegration(p => ({ ...p, provider: e.target.value }))}
                  className="input-field text-xs">
                  <option value="slack">Slack</option>
                  <option value="github">GitHub</option>
                  <option value="pagerduty">PagerDuty</option>
                  <option value="datadog">Datadog</option>
                </select>
                <input type="text" value={newIntegration.config} onChange={e => setNewIntegration(p => ({ ...p, config: e.target.value }))}
                  className="input-field text-xs font-mono" placeholder='{"token": "..."}' />
              </div>
              <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                onClick={createIntegration} disabled={creating || !newIntegration.config}
                className="btn-primary text-[10px] flex items-center gap-1.5">
                {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link className="h-3.5 w-3.5" />}
                Add Integration
              </motion.button>
            </div>
            <div className="glass-panel p-5 rounded-xl">
              <h4 className="text-[9px] text-zinc-500 uppercase tracking-wider font-mono mb-3">Active Integrations</h4>
              {integrations.length === 0 ? (
                <p className="text-[11px] text-zinc-600 font-mono text-center py-4">No integrations configured.</p>
              ) : (
                <div className="space-y-2">
                  {integrations.map((int, i) => (
                    <div key={int.id || i} className="flex items-center justify-between bg-zinc-900/30 border border-zinc-800/30 rounded-lg p-3">
                      <div className="flex items-center gap-3">
                        <div className="h-7 w-7 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-[9px] font-mono text-zinc-400 uppercase">
                          {int.provider?.slice(0, 2)}
                        </div>
                        <div>
                          <span className="text-xs text-zinc-300 font-medium capitalize">{int.provider}</span>
                        </div>
                      </div>
                      <span className={`flex items-center gap-1 text-[9px] font-mono ${int.is_active ? 'text-emerald-400' : 'text-zinc-600'}`}>
                        {int.is_active ? <CheckCircle className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                        {int.is_active ? 'Connected' : 'Disconnected'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminPanel;
