import React, { useState } from 'react';
import { Approval } from '../types';
import { GitPullRequest, Database, Check, X, ShieldAlert, Loader2 } from 'lucide-react';

interface ApprovalPanelProps {
  approvals: Approval[];
  onDecideApproval: (id: string, status: 'approved' | 'rejected', comments: string) => void;
  isProcessing: boolean;
}

export const ApprovalPanel: React.FC<ApprovalPanelProps> = ({ 
  approvals, 
  onDecideApproval, 
  isProcessing 
}) => {
  const [comments, setComments] = useState('');
  const [selectedApproval, setSelectedApproval] = useState<Approval | null>(null);

  const getPendingApprovals = () => approvals.filter((a) => a.status === 'pending');
  const getProcessedApprovals = () => approvals.filter((a) => a.status !== 'pending');

  const renderDiff = (diffText: unknown) => {
    if (typeof diffText !== 'string') return null;
    const lines = diffText.split('\n');
    return (
      <div className="bg-[#09090b] border border-zinc-800 rounded font-mono text-[10px] leading-relaxed p-4 overflow-x-auto max-h-[350px]">
        {lines.map((line, idx) => {
          let lineClass = 'text-zinc-500';
          if (line.startsWith('+') && !line.startsWith('+++')) {
            lineClass = 'bg-emerald-950/50 text-emerald-400 px-1';
          } else if (line.startsWith('-') && !line.startsWith('---')) {
            lineClass = 'bg-red-950/50 text-red-400 px-1';
          } else if (line.startsWith('@@')) {
            lineClass = 'text-indigo-400 font-semibold';
          } else if (line.trim().length > 0) {
            lineClass = 'text-zinc-300';
          }
          return (
            <div key={idx} className={lineClass}>
              {line}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Approvals Feed List */}
      <div className="lg:col-span-1 space-y-6">
        <div className="glass-panel rounded-lg overflow-hidden">
          <div className="p-4 border-b border-[#27272a] bg-[#0c0c0e]">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Pending Review Gate</h3>
          </div>
          <div className="divide-y divide-[#27272a]">
            {getPendingApprovals().length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500">No pending approvals. All gates clear.</div>
            ) : (
              getPendingApprovals().map((appr) => (
                <div
                  key={appr.id}
                  onClick={() => {
                    setSelectedApproval(appr);
                    setComments('');
                  }}
                  className={`p-4 cursor-pointer transition-all duration-150 ${
                    selectedApproval?.id === appr.id 
                      ? 'bg-zinc-800/40 border-l-2 border-primary' 
                      : 'hover:bg-zinc-900/30'
                  }`}
                >
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-[11px] font-mono text-zinc-300 flex items-center space-x-1.5">
                      {appr.action_type === 'git_pr' ? <GitPullRequest className="h-3.5 w-3.5 text-indigo-400" /> : <Database className="h-3.5 w-3.5 text-amber-500" />}
                      <span>{appr.action_type.toUpperCase()}</span>
                    </span>
                    <span className="bg-amber-950/80 text-amber-400 border border-amber-800/60 px-2 py-0.5 rounded text-[9px] uppercase font-mono">
                      Awaiting
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-500 font-mono mb-1 truncate">ID: {appr.id.slice(0, 8)}...</p>
                  <p className="text-[11px] text-zinc-400 leading-snug">
                    {appr.action_type === 'git_pr' 
                      ? `Push repair patch to ${appr.details.repo || 'repository'}` 
                      : 'Apply automated SQL schema alteration'}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Processed / History Approvals */}
        <div className="glass-panel rounded-lg overflow-hidden">
          <div className="p-4 border-b border-[#27272a] bg-[#0c0c0e]">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Approval Audit History</h3>
          </div>
          <div className="divide-y divide-[#27272a] max-h-[250px] overflow-y-auto">
            {getProcessedApprovals().length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-600">No historical audit decisions.</div>
            ) : (
              getProcessedApprovals().map((appr) => (
                <div key={appr.id} className="p-4 bg-zinc-900/10 text-xs">
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-mono text-zinc-400 font-medium">{appr.action_type}</span>
                    <span className={`px-1.5 rounded text-[9px] font-mono uppercase ${
                      appr.status === 'approved' 
                        ? 'bg-emerald-950/50 text-emerald-400 border border-emerald-800' 
                        : 'bg-red-950/50 text-red-400 border border-red-800'
                    }`}>
                      {appr.status}
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-500 font-mono">By: {appr.decided_by} | {new Date(appr.decided_at || '').toLocaleDateString()}</p>
                  {appr.comments && <p className="text-[11px] text-zinc-400 mt-2 bg-zinc-950 p-1.5 rounded font-sans italic">"{appr.comments}"</p>}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Main Review Column */}
      <div className="lg:col-span-2">
        {selectedApproval && selectedApproval.status === 'pending' ? (
          <div className="glass-panel p-6 rounded-lg space-y-6">
            <div className="flex justify-between items-start border-b border-zinc-800 pb-4">
              <div>
                <span className="text-[9px] text-zinc-500 uppercase tracking-widest font-mono">Approval Ticket Review</span>
                <h2 className="text-sm font-semibold text-zinc-200 mt-0.5 flex items-center space-x-2">
                  <span>Authorize Action for Incident:</span>
                  <span className="font-mono text-xs text-primary">{selectedApproval.incident_id.slice(0, 8)}...</span>
                </h2>
              </div>
              <ShieldAlert className="h-5 w-5 text-amber-500 animate-pulse" />
            </div>

            {/* Change details visualizer */}
            <div className="space-y-4">
              <div>
                <h4 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Execution Specifications</h4>
                <div className="bg-zinc-900/60 border border-zinc-800 p-4 rounded text-xs space-y-2 font-mono text-zinc-400">
                  {selectedApproval.action_type === 'git_pr' ? (
                    <>
                      <p><strong>Target Repository:</strong> {String(selectedApproval.details.repo ?? '')}</p>
                      <p><strong>Target File:</strong> {String(selectedApproval.details.file_path ?? '')}</p>
                      <p><strong>Message:</strong> {String(selectedApproval.details.commit_message ?? '')}</p>
                    </>
                  ) : (
                    <>
                      <p><strong>Direct SQL Command:</strong></p>
                      <code className="text-amber-400 block mt-1">{String(selectedApproval.details.sql ?? '')}</code>
                    </>
                  )}
                </div>
              </div>

              {Boolean(selectedApproval.details.diff) && (
                <div>
                  <h4 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Automated Code Patch Diff</h4>
                  {renderDiff(String(selectedApproval.details.diff))}
                </div>
              )}
            </div>

            {/* Form actions */}
            <div className="space-y-4 border-t border-zinc-800 pt-6">
              <div>
                <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider block mb-2">Reviewer Verification Comments</label>
                <textarea
                  placeholder="Verify validation checks, then comment here. (e.g. Verified casting looks correct. Approved for production merge.)"
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  rows={3}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded p-3 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-primary resize-none"
                />
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => {
                    onDecideApproval(selectedApproval.id, 'rejected', comments);
                    setSelectedApproval(null);
                  }}
                  disabled={isProcessing}
                  className="bg-zinc-950 border border-red-900/60 hover:bg-red-950/20 disabled:opacity-50 text-red-400 px-4 py-2 rounded text-xs font-semibold transition-all duration-150 flex items-center space-x-1.5"
                >
                  <X className="h-4 w-4" />
                  <span>Reject Execution</span>
                </button>
                <button
                  onClick={() => {
                    onDecideApproval(selectedApproval.id, 'approved', comments);
                    setSelectedApproval(null);
                  }}
                  disabled={isProcessing}
                  className="bg-primary hover:bg-primary/80 disabled:bg-primary/50 text-white px-5 py-2 rounded text-xs font-semibold transition-all duration-150 flex items-center space-x-1.5 shadow-lg glow-indigo"
                >
                  {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  <span>Approve & Execute</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="glass-panel p-16 rounded-lg text-center text-zinc-500 flex flex-col items-center justify-center space-y-3">
            <GitPullRequest className="h-8 w-8 text-zinc-600" />
            <div className="text-xs">Select a pending approval gate item from the review panel side feed to evaluate safety details, authorize, or reject repairs.</div>
          </div>
        )}
      </div>
    </div>
  );
};
export default ApprovalPanel;
