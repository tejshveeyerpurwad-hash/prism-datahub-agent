import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../services/api';
import { Network, Loader2, Database, ArrowRight, BarChart3, BrainCircuit } from 'lucide-react';

const platformColors: Record<string, string> = {
  snowflake: 'bg-blue-950/60 text-blue-400 border-blue-800/40',
  postgres: 'bg-indigo-950/60 text-indigo-400 border-indigo-800/40',
  dbt: 'bg-amber-950/60 text-amber-400 border-amber-800/40',
  tableau: 'bg-emerald-950/60 text-emerald-400 border-emerald-800/40',
  looker: 'bg-violet-950/60 text-violet-400 border-violet-800/40',
  mlflow: 'bg-red-950/60 text-red-400 border-red-800/40',
};

export const GraphExplorer: React.FC = () => {
  const [urn, setUrn] = useState('urn:li:dataset:(urn:li:dataPlatform:snowflake,db.public.orders,PROD)');
  const [graphData, setGraphData] = useState<{ nodes: any[]; links: any[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchGraph = async () => {
    if (!urn) return;
    setLoading(true); setError('');
    try {
      const data = await api.getLineage(urn);
      setGraphData(data);
    } catch { setError('Failed to load lineage data.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchGraph(); }, []);

  const selectNode = (nodeUrn: string) => {
    setUrn(nodeUrn);
    fetchGraph();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-zinc-100 flex items-center gap-2.5">
          <Network className="h-5 w-5 text-primary" />
          DataHub Lineage Explorer
        </h2>
      </div>

      <div className="glass-panel p-5 rounded-xl">
        <div className="flex gap-3 items-end">
          <div className="flex-1">
            <label htmlFor="graph-urn" className="text-[9px] text-zinc-500 uppercase tracking-wider font-mono block mb-1.5">Dataset URN</label>
            <input id="graph-urn" type="text" value={urn} onChange={e => setUrn(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && fetchGraph()}
              className="input-field text-xs font-mono" placeholder="urn:li:dataset:..." />
          </div>
          <motion.button onClick={fetchGraph} disabled={loading || !urn} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
            className="btn-primary flex items-center gap-1.5 h-[38px]">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Network className="h-4 w-4" />}
            <span className="text-[10px]">Trace Lineage</span>
          </motion.button>
        </div>
        {error && <p className="text-[10px] text-red-400 font-mono mt-2">{error}</p>}
      </div>

      <AnimatePresence mode="wait">
        {loading ? (
          <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="glass-panel rounded-xl p-12 flex flex-col items-center justify-center">
            <Loader2 className="h-8 w-8 text-primary animate-spin mb-3" />
            <p className="text-xs text-zinc-500">Tracing lineage through DataHub metadata graph...</p>
          </motion.div>
        ) : !graphData ? (
          <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="glass-panel rounded-xl p-12 text-center">
            <Network className="h-8 w-8 text-zinc-700 mx-auto mb-3" />
            <p className="text-xs text-zinc-500">Enter a dataset URN and click "Trace Lineage" to explore the DataHub metadata graph.</p>
          </motion.div>
        ) : (
          <motion.div key="data" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="glass-panel p-5 rounded-xl">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-3">
                <h4 className="text-[9px] text-zinc-500 uppercase tracking-wider font-mono flex items-center gap-1.5">
                  <ArrowRight className="h-3 w-3 rotate-180 text-blue-400" />
                  Upstream Sources
                </h4>
                {(graphData.nodes || []).filter((n: any) => n.direction === 'upstream').map((node: any, i: number) => (
                  <GraphNode key={node.urn || i} node={node} onSelect={selectNode} index={i} />
                ))}
                {!(graphData.nodes || []).some((n: any) => n.direction === 'upstream') && (
                  <p className="text-[10px] text-zinc-600 font-mono">No upstream sources found</p>
                )}
              </div>

              <div className="space-y-3">
                <h4 className="text-[9px] text-zinc-300 uppercase tracking-wider font-mono flex items-center gap-1.5">
                  <Database className="h-3 w-3 text-primary" />
                  Target Dataset
                </h4>
                <div className="bg-zinc-900/60 border border-primary/30 rounded-lg p-3.5 shadow-sm shadow-primary/10">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="h-5 w-5 rounded bg-zinc-800 flex items-center justify-center text-[8px] font-mono text-zinc-400">DS</div>
                    <span className="text-xs font-semibold text-zinc-200 font-mono truncate">
                      {urn.split(',').slice(-2, -1)[0]?.replace('(', '') ?? urn.split(':').pop()}
                    </span>
                  </div>
                  <p className="text-[8px] text-zinc-600 font-mono truncate">{urn}</p>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-[9px] text-zinc-500 uppercase tracking-wider font-mono flex items-center gap-1.5">
                  <ArrowRight className="h-3 w-3 text-red-400" />
                  Downstream Impact
                </h4>
                {(graphData.nodes || []).filter((n: any) => n.direction === 'downstream').map((node: any, i: number) => (
                  <GraphNode key={node.urn || i} node={node} onSelect={selectNode} index={i} />
                ))}
                {!(graphData.nodes || []).some((n: any) => n.direction === 'downstream') && (
                  <p className="text-[10px] text-zinc-600 font-mono">No downstream dependencies found</p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const GraphNode: React.FC<{ node: any; onSelect: (urn: string) => void; index: number }> = ({ node, onSelect, index }) => {
  const platform = (node.platform || '').toLowerCase();
  const platColor = platformColors[platform] || 'bg-zinc-800/60 text-zinc-400 border-zinc-700/40';

  return (
    <motion.button initial={{ opacity: 0, x: -5 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.03 }}
      onClick={() => node.urn && onSelect(node.urn)}
      className="w-full text-left bg-zinc-900/40 border border-zinc-800/40 rounded-lg p-3 hover:bg-zinc-900/60 hover:border-zinc-700/60 transition-all group">
      <div className="flex items-center gap-2 mb-1">
        <div className={`h-5 w-5 rounded flex items-center justify-center text-[7px] font-mono font-bold ${platColor}`}>
          {node.type?.includes('ML') ? <BrainCircuit className="h-3 w-3" /> :
           node.type?.includes('Dashboard') || node.type?.includes('Looker') ? <BarChart3 className="h-3 w-3" /> :
           <Database className="h-3 w-3" />}
        </div>
        <span className="text-[11px] text-zinc-200 font-medium truncate group-hover:text-primary transition-colors">{node.name || 'Unknown'}</span>
      </div>
      <div className="flex items-center gap-2 text-[9px] text-zinc-500 font-mono">
        <span>{node.type || 'Dataset'}</span>
        <span>·</span>
        <span>{node.platform}</span>
        {node.impact_score !== undefined && (
          <>
            <span>·</span>
            <span className={node.impact_score > 0.7 ? 'text-red-400' : 'text-amber-400'}>
              Impact: {(node.impact_score * 100).toFixed(0)}%
            </span>
          </>
        )}
      </div>
    </motion.button>
  );
};

export default GraphExplorer;
