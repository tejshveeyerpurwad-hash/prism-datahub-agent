import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Approval } from '../types';
import { GitPullRequest, Check, X, Loader2, AlertCircle } from 'lucide-react';

interface ApprovalPanelProps {
  approvals: Approval[];
  onDecideApproval: (id: string, status: 'approved' | 'rejected', comments: string) => void;
  isProcessing: boolean;
}

export const ApprovalPanel: React.FC<ApprovalPanelProps> = ({ approvals, onDecideApproval, isProcessing }) => {
  const [comments, setComments] = useState('');
  const [selectedApproval, setSelectedApproval] = useState<Approval | null>(null);

  const pending = approvals.filter(a => a.status === 'pending');
  const processed = approvals.filter(a => a.status !== 'pending');

  const span: Record<string, string> = {
    approved: 'text-emerald-400 bg-emerald-950/40 border-emerald-800/30',
    rejected: 'text-red-400 bg-red-950/40 border-red-800/30',
    pending: 'text-amber-400 bg-amber-950/40 border-amber-800/30',
  };

  const getActionLabel = (t: string) => t.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-zinc-100 flex items-center gap-2.5">
          <GitPullRequest className="h-5 w-5 text-primary" />
          Approval Queue
        </h2>
        <span className="text-[9px] font-mono text-zinc-600">{pending.length} pending · {processed.length} reviewed</span>
      </div>

      {selectedApproval ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="glass-panel p-5 rounded-xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
              <GitPullRequest className="h-4 w-4 text-primary" />
              {getActionLabel(selectedApproval.action_type)}
            </h3>
            <button onClick={() => setSelectedApproval(null)} className="text-[9px] text-zinc-600 hover:text-zinc-400 transition-colors font-mono">Back to list</button>
          </div>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div>
              <p className="text-[9px] text-zinc-500 uppercase font-mono tracking-wider mb-0.5">Action Type</p>
              <p className="text-[11px] text-zinc-300 font-mono">{getActionLabel(selectedApproval.action_type)}</p>
            </div>
            <div>
              <p className="text-[9px] text-zinc-500 uppercase font-mono tracking-wider mb-0.5">Agent</p>
              <p className="text-[11px] text-zinc-300 font-mono">{selectedApproval.agent_name || 'System'}</p>
            </div>
            <div>
              <p className="text-[9px] text-zinc-500 uppercase font-mono tracking-wider mb-0.5">Incident</p>
              <p className="text-[11px] text-zinc-300 font-mono">#{selectedApproval.incident_id.slice(0, 8)}</p>
            </div>
            <div>
              <p className="text-[9px] text-zinc-500 uppercase font-mono tracking-wider mb-0.5">Requested</p>
              <p className="text-[11px] text-zinc-300 font-mono">{new Date(selectedApproval.requested_at).toLocaleString()}</p>
            </div>
          </div>
          <div className="mb-4">
            <p className="text-[9px] text-zinc-500 uppercase font-mono tracking-wider mb-1">Details</p>
            <pre className="text-[10px] text-zinc-400 font-mono bg-zinc-900/40 rounded-lg p-3 max-h-[200px] overflow-auto whitespace-pre-wrap">
              {JSON.stringify(selectedApproval.details, null, 2)}
            </pre>
          </div>
          <div className="mb-4">
            <label className="text-[9px] text-zinc-500 uppercase font-mono tracking-wider block mb-1">Review Comments</label>
            <textarea value={comments} onChange={e => setComments(e.target.value)} rows={3}
              className="input-field text-xs w-full resize-none" placeholder="Enter your review comments..." />
          </div>
          <div className="flex gap-3">
            <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
              onClick={() => { onDecideApproval(selectedApproval.id, 'approved', comments); setSelectedApproval(null); setComments(''); }}
              disabled={isProcessing}
              className="flex-1 bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-800 disabled:text-zinc-600 text-white text-[10px] font-medium py-2.5 rounded-lg transition-all flex items-center justify-center gap-1.5">
              {isProcessing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              Approve
            </motion.button>
            <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
              onClick={() => { onDecideApproval(selectedApproval.id, 'rejected', comments); setSelectedApproval(null); setComments(''); }}
              disabled={isProcessing}
              className="flex-1 bg-red-600/80 hover:bg-red-600 disabled:bg-zinc-800 disabled:text-zinc-600 text-white text-[10px] font-medium py-2.5 rounded-lg transition-all flex items-center justify-center gap-1.5">
              {isProcessing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
              Reject
            </motion.button>
          </div>
        </motion.div>
      ) : (
        <>
          <div className="glass-panel p-5 rounded-xl">
            <h3 className="text-[9px] text-amber-400 uppercase tracking-wider font-mono mb-3 flex items-center gap-1.5">
              <AlertCircle className="h-3 w-3" />
              Pending Review ({pending.length})
            </h3>
            {pending.length === 0 ? (
              <div className="text-center py-8">
                <Check className="h-6 w-6 text-emerald-500/60 mx-auto mb-2" />
                <p className="text-[11px] text-zinc-500">All caught up — no pending approvals.</p>
              </div>
            ) : (
              <div className="space-y-2">
                <AnimatePresence>
                  {pending.map((a, i) => (
                    <motion.button key={a.id} initial={{ opacity: 0, x: -5 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }}
                      onClick={() => setSelectedApproval(a)}
                      className="w-full text-left bg-zinc-900/40 border border-zinc-800/40 rounded-lg p-3 hover:bg-zinc-900/60 hover:border-zinc-700/60 transition-all group">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-xs font-semibold text-zinc-200 group-hover:text-primary transition-colors">{getActionLabel(a.action_type)}</span>
                        <span className="text-[9px] font-mono text-zinc-600">{a.agent_name}</span>
                      </div>
                      <p className="text-[10px] text-zinc-500 truncate">Incident #{a.incident_id.slice(0, 8)}</p>
                    </motion.button>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>

          {processed.length > 0 && (
            <div className="glass-panel p-5 rounded-xl">
              <h3 className="text-[9px] text-zinc-500 uppercase tracking-wider font-mono mb-3">Review History</h3>
              <div className="space-y-1.5">
                {processed.map(a => (
                  <div key={a.id} className="flex items-center justify-between bg-zinc-900/20 border border-zinc-800/20 rounded-lg px-3 py-2">
                    <div className="flex-1 min-w-0">
                      <span className="text-[11px] text-zinc-400 font-medium truncate block">{getActionLabel(a.action_type)}</span>
                      <span className="text-[9px] text-zinc-600 font-mono">{a.agent_name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-medium border ${span[a.status] || 'text-zinc-500'}`}>
                        {a.status === 'approved' ? 'Approved' : a.status === 'rejected' ? 'Rejected' : a.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default ApprovalPanel;
