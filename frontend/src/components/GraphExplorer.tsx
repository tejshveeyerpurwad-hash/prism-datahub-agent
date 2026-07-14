import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Network, ArrowRight, ShieldAlert, Loader2 } from 'lucide-react';

export const GraphExplorer: React.FC = () => {
  const [urn, setUrn] = useState('urn:li:dataset:(urn:li:dataPlatform:snowflake,db.public.orders,PROD)');
  const [graphData, setGraphData] = useState<{ nodes: any[]; links: any[] } | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchGraph = async () => {
    if (!urn) return;
    setLoading(true);
    try {
      const data = await api.getLineage(urn);
      setGraphData(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGraph();
  }, []);

  const getPlatformIcon = (platform: string) => {
    // Return emoji/abbreviation for platforms
    switch (platform.toLowerCase()) {
      case 'snowflake':
        return '❄️';
      case 'postgres':
        return '🐘';
      case 'dbt':
        return '⚙️';
      case 'tableau':
        return '📊';
      default:
        return '💾';
    }
  };

  const getSeverityBorder = (score: number) => {
    if (score >= 0.8) return 'border-red-500/80 shadow-[0_0_10px_rgba(239,68,68,0.2)]';
    if (score >= 0.5) return 'border-amber-500/80';
    return 'border-zinc-800';
  };

  return (
    <div className="space-y-6">
      {/* Lineage input controls */}
      <div className="glass-panel p-5 rounded-lg flex flex-col md:flex-row md:items-center space-y-4 md:space-y-0 md:space-x-4">
        <div className="flex-1">
          <label className="text-[10px] text-zinc-500 uppercase font-mono block mb-1">Target Lineage Center URN</label>
          <input
            type="text"
            placeholder="urn:li:dataset:..."
            value={urn}
            onChange={(e) => setUrn(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-zinc-300 font-mono focus:outline-none focus:border-primary"
          />
        </div>
        <button
          onClick={fetchGraph}
          disabled={loading}
          className="bg-primary hover:bg-primary/80 disabled:bg-primary/50 text-white font-medium text-xs px-5 py-2.5 rounded transition-all duration-150 flex items-center justify-center space-x-1.5 md:self-end h-[38px]"
        >
          {loading ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Network className="h-4.5 w-4.5" />}
          <span>Trace Lineage</span>
        </button>
      </div>

      {/* Graphical lineage map (SVG Flowchart Layout) */}
      <div className="glass-panel p-6 rounded-lg min-h-[400px] flex flex-col justify-between">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Enterprise Lineage Visualizer</h3>
          <span className="text-[10px] text-zinc-500 font-mono">Annotated lineage with automated cascading threat weights.</span>
        </div>

        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20 text-zinc-500">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <span className="text-xs mt-2 font-mono">Resolving metadata lineage nodes...</span>
          </div>
        ) : graphData ? (
          <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-6 items-center py-10 relative">
            {/* Columns representing upstream, target, downstream */}
            
            {/* 1. Upstream Nodes */}
            <div className="space-y-4 flex flex-col items-center">
              <span className="text-[9px] text-zinc-500 uppercase tracking-widest font-mono border-b border-zinc-800 pb-1 w-full text-center">
                Upstream (Sources)
              </span>
              {graphData.nodes.filter(n => n.group === 'upstream').map((node) => (
                <div 
                  key={node.id}
                  className={`bg-[#0c0c0e]/80 border ${getSeverityBorder(node.risk_score)} w-64 p-3 rounded-lg text-xs transition-all hover:bg-zinc-800/20`}
                >
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-zinc-400 font-semibold font-mono truncate max-w-[150px]">{node.name}</span>
                    <span>{getPlatformIcon(node.id.includes('postgres') ? 'postgres' : 'snowflake')}</span>
                  </div>
                  <div className="flex justify-between items-center text-[9px] text-zinc-500">
                    <span>Threat weight: {Math.round(node.risk_score * 100)}%</span>
                  </div>
                </div>
              ))}
              {graphData.nodes.filter(n => n.group === 'upstream').length === 0 && (
                <span className="text-xs text-zinc-600 italic">No upstreams tracked.</span>
              )}
            </div>

            {/* 2. Central Target Node */}
            <div className="flex flex-col items-center py-4 bg-zinc-900/10 border border-zinc-800/40 p-4 rounded-xl shadow-inner">
              <span className="text-[9px] text-zinc-500 uppercase tracking-widest font-mono border-b border-zinc-800 pb-1 w-full text-center mb-4">
                Inspection Entity
              </span>
              {graphData.nodes.filter(n => n.group === 'target').map((node) => (
                <div 
                  key={node.id}
                  className="bg-zinc-950 border-2 border-primary w-64 p-4 rounded-lg text-xs shadow-2xl relative glow-indigo"
                >
                  <div className="absolute -top-2 -right-2 bg-indigo-950 text-indigo-400 border border-indigo-800 h-5 w-5 rounded-full flex items-center justify-center font-mono text-[9px] font-bold">
                    ★
                  </div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-zinc-200 font-bold font-mono truncate max-w-[155px]" title={node.id}>
                      {node.name}
                    </span>
                    <span>❄️</span>
                  </div>
                  <p className="text-[10px] text-zinc-500 font-mono truncate">{node.id}</p>
                </div>
              ))}
            </div>

            {/* 3. Downstream Nodes */}
            <div className="space-y-4 flex flex-col items-center">
              <span className="text-[9px] text-zinc-500 uppercase tracking-widest font-mono border-b border-zinc-800 pb-1 w-full text-center">
                Downstream (Consumers)
              </span>
              {graphData.nodes.filter(n => n.group === 'downstream').map((node) => (
                <div 
                  key={node.id}
                  className={`bg-[#0c0c0e]/80 border ${getSeverityBorder(node.risk_score)} w-64 p-3 rounded-lg text-xs transition-all hover:bg-zinc-800/20`}
                >
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-zinc-400 font-semibold font-mono truncate max-w-[150px]">{node.name}</span>
                    <span>{getPlatformIcon(node.name.includes('dashboard') ? 'tableau' : 'snowflake')}</span>
                  </div>
                  <div className="flex justify-between items-center text-[9px]">
                    <span className="text-zinc-500">Threat weight: {Math.round(node.risk_score * 100)}%</span>
                    {node.risk_score >= 0.8 && (
                      <span className="text-red-400 flex items-center space-x-0.5 animate-pulse font-mono font-bold text-[8px] uppercase">
                        <ShieldAlert className="h-3 w-3" />
                        <span>High Risk</span>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-xs text-zinc-500 italic">
            Enter a URN above and click Trace Lineage.
          </div>
        )}

        <div className="border-t border-zinc-800 pt-4 flex justify-between items-center text-[10px] text-zinc-500">
          <span>Metadata Source: DataHub GraphQL</span>
          <span>Depth Limit: 3 steps</span>
        </div>
      </div>
    </div>
  );
};
export default GraphExplorer;
