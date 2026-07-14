import React, { useState } from 'react';
import { KnowledgeMemory } from '../types';
import { api } from '../services/api';
import { Search, BrainCircuit, Plus, Loader2, Sparkles } from 'lucide-react';

export const MemorySearch: React.FC = () => {
  const [query, setQuery] = useState('');
  const [memories, setMemories] = useState<KnowledgeMemory[]>([]);
  const [loading, setLoading] = useState(false);

  // Custom addition states
  const [showAdd, setShowAdd] = useState(false);
  const [topic, setTopic] = useState('');
  const [content, setContent] = useState('');
  const [urn, setUrn] = useState('');
  const [adding, setAdding] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query) return;
    setLoading(true);
    try {
      const data = await api.searchMemory(query);
      setMemories(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic || !content) return;
    setAdding(true);
    try {
      await api.createMemory({ topic, content, urn: urn || undefined });
      setTopic('');
      setContent('');
      setUrn('');
      setShowAdd(false);
      // Re-query if search was active
      if (query) {
        const data = await api.searchMemory(query);
        setMemories(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Search Input and Creation Columns */}
      <div className="lg:col-span-1 space-y-6">
        {/* Search controls */}
        <div className="glass-panel p-5 rounded-lg space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Search Semantic Memory</h3>
          <form onSubmit={handleSearch} className="flex space-x-2">
            <input
              type="text"
              placeholder="e.g. snowflake amount column type drift"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="flex-1 bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-primary"
            />
            <button
              type="submit"
              className="bg-primary hover:bg-primary/80 text-white p-2 rounded transition-all duration-150"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>
          <div className="text-[10px] text-zinc-500 font-mono flex items-center space-x-1.5 bg-zinc-900/40 p-2 border border-zinc-800/80 rounded">
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            <span>PRISM weights decision logic dynamically based on indexed resolutions.</span>
          </div>
        </div>

        {/* Create Memory Form trigger */}
        <div className="glass-panel p-5 rounded-lg space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Index Custom Learnings</h3>
            <button
              onClick={() => setShowAdd(!showAdd)}
              className="text-primary hover:text-primary/80 transition-all"
            >
              <Plus className={`h-4 w-4 transform transition-transform duration-200 ${showAdd ? 'rotate-45' : ''}`} />
            </button>
          </div>

          {showAdd && (
            <form onSubmit={handleCreateMemory} className="space-y-3 pt-2">
              <div>
                <label className="text-[10px] text-zinc-500 uppercase font-mono block mb-1">Knowledge Topic</label>
                <input
                  type="text"
                  placeholder="Snowflake Casting Fix"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-primary"
                  required
                />
              </div>
              <div>
                <label className="text-[10px] text-zinc-500 uppercase font-mono block mb-1">Target Asset URN (Optional)</label>
                <input
                  type="text"
                  placeholder="urn:li:dataset:..."
                  value={urn}
                  onChange={(e) => setUrn(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] text-zinc-500 uppercase font-mono block mb-1">Diagnostic Learnings</label>
                <textarea
                  placeholder="Describe resolution strategy. Future reasoning loops will evaluate this script."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={4}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded p-2.5 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-primary resize-none"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={adding}
                className="w-full bg-primary hover:bg-primary/80 text-white font-medium text-xs py-2 rounded transition-all flex items-center justify-center space-x-1.5"
              >
                {adding && <Loader2 className="h-3 w-3 animate-spin" />}
                <span>Record Learnings</span>
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Search results Column */}
      <div className="lg:col-span-2">
        <div className="glass-panel p-6 rounded-lg space-y-4">
          <div className="flex items-center space-x-2 border-b border-zinc-800 pb-3">
            <BrainCircuit className="h-5 w-5 text-indigo-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">Similarity Match Outputs</h3>
          </div>

          <div className="space-y-4">
            {loading ? (
              <div className="p-16 text-center flex flex-col justify-center items-center space-y-2 text-zinc-500">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span className="text-xs">Computing pgvector cosine similarity...</span>
              </div>
            ) : memories.length === 0 ? (
              <div className="p-16 text-center text-xs text-zinc-600">
                Type search metrics (e.g. schema drift) to extract enterprise resolution intelligence from vectorized DB logs.
              </div>
            ) : (
              memories.map((mem) => (
                <div key={mem.id} className="bg-zinc-900/60 border border-zinc-800 rounded p-4 space-y-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-semibold text-xs text-zinc-200">{mem.topic}</h4>
                      {mem.urn && <span className="text-[9px] text-zinc-500 font-mono break-all block mt-0.5">{mem.urn}</span>}
                    </div>
                    {mem.similarity !== undefined && (
                      <span className="bg-indigo-950 text-indigo-400 border border-indigo-900 px-2 py-0.5 rounded text-[9px] font-mono">
                        Match: {Math.round(mem.similarity * 100)}%
                      </span>
                    )}
                  </div>
                  <p className="text-zinc-400 text-[11px] leading-relaxed whitespace-pre-line font-mono bg-zinc-950/60 p-3 border border-zinc-900 rounded">
                    {mem.content}
                  </p>
                  <div className="text-[9px] text-zinc-600 font-mono pt-1 text-right">
                    Indexed: {new Date(mem.created_at).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
export default MemorySearch;
