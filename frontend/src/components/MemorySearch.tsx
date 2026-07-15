import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { KnowledgeMemory } from '../types';
import { api } from '../services/api';
import { Search, BrainCircuit, Plus, Loader2, Sparkles, Clock } from 'lucide-react';

export const MemorySearch: React.FC = () => {
  const [query, setQuery] = useState('');
  const [memories, setMemories] = useState<KnowledgeMemory[]>([]);
  const [loading, setLoading] = useState(false);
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
    } catch { /* ignore */ }
    finally { setLoading(false); }
  };

  const handleAdd = async () => {
    if (!topic || !content) return;
    setAdding(true);
    try {
      await api.createMemory({ topic, content, urn: urn || undefined });
      setTopic(''); setContent(''); setUrn(''); setShowAdd(false);
      if (query) handleSearch({ preventDefault: () => {} } as React.FormEvent);
    } catch { /* ignore */ }
    finally { setAdding(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-zinc-100 flex items-center gap-2.5">
          <BrainCircuit className="h-5 w-5 text-primary" />
          Knowledge Memory
        </h2>
        <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
          onClick={() => setShowAdd(!showAdd)}
          className="btn-primary text-[10px] flex items-center gap-1.5">
          {showAdd ? <Plus className="h-3.5 w-3.5 rotate-45" /> : <Plus className="h-3.5 w-3.5" />}
          {showAdd ? 'Cancel' : 'Add Memory'}
        </motion.button>
      </div>

      <AnimatePresence>
        {showAdd && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            className="glass-panel rounded-xl overflow-hidden">
            <div className="p-5 space-y-3">
              <h3 className="text-[9px] text-primary uppercase tracking-wider font-mono flex items-center gap-1.5">
                <Sparkles className="h-3 w-3" />
                New Knowledge Memory
              </h3>
              <div>
                <label className="text-[9px] text-zinc-500 uppercase font-mono tracking-wider block mb-1">Topic</label>
                <input type="text" value={topic} onChange={e => setTopic(e.target.value)} className="input-field text-xs" placeholder="e.g. Incident Resolution Patterns" />
              </div>
              <div>
                <label className="text-[9px] text-zinc-500 uppercase font-mono tracking-wider block mb-1">Content</label>
                <textarea value={content} onChange={e => setContent(e.target.value)} rows={3} className="input-field text-xs w-full resize-none" placeholder="Describe what was learned..." />
              </div>
              <div>
                <label className="text-[9px] text-zinc-500 uppercase font-mono tracking-wider block mb-1">Associated URN (optional)</label>
                <input type="text" value={urn} onChange={e => setUrn(e.target.value)} className="input-field text-xs" placeholder="urn:li:dataset:..." />
              </div>
              <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                onClick={handleAdd} disabled={adding || !topic || !content}
                className="btn-primary text-[10px] flex items-center gap-1.5">
                {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                Store Memory
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleSearch}>
        <div className="glass-panel p-2.5 rounded-xl flex gap-2 items-center">
          <Search className="h-4 w-4 text-zinc-600 ml-2 shrink-0" />
          <input type="text" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search knowledge memory by topic, content, or URN..."
            className="flex-1 bg-transparent border-none outline-none text-xs text-zinc-200 placeholder-zinc-600 font-mono" />
          <motion.button type="submit" disabled={loading || !query} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
            className="btn-primary text-[10px] flex items-center gap-1.5 shrink-0">
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            Search
          </motion.button>
        </div>
      </form>

      <AnimatePresence mode="wait">
        {loading ? (
          <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="glass-panel rounded-xl p-12 flex flex-col items-center justify-center">
            <Loader2 className="h-8 w-8 text-primary animate-spin mb-3" />
            <p className="text-xs text-zinc-500">Searching knowledge graph...</p>
          </motion.div>
        ) : memories.length === 0 ? (
          <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="glass-panel rounded-xl p-12 text-center">
            <BrainCircuit className="h-8 w-8 text-zinc-700 mx-auto mb-3" />
            <p className="text-xs text-zinc-500 mb-1">{query ? 'No memories found for your query.' : 'Search the knowledge memory to find past learnings.'}</p>
            <p className="text-[10px] text-zinc-600 font-mono">{query ? 'Try different keywords or browse broader topics.' : 'Use the search bar above to get started.'}</p>
          </motion.div>
        ) : (
          <motion.div key="results" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="space-y-2">
            {memories.map((m, i) => (
              <motion.div key={m.id || i} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                className="glass-panel p-4 rounded-xl">
                <div className="flex items-start justify-between mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="h-6 w-6 rounded bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                      <BrainCircuit className="h-3 w-3 text-primary" />
                    </div>
                    <span className="text-xs font-semibold text-zinc-200">{m.topic}</span>
                  </div>
                  <span className="text-[9px] text-zinc-600 font-mono shrink-0">#{m.id}</span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed mb-2">{m.content}</p>
                <div className="flex items-center gap-3 text-[9px] font-mono text-zinc-600">
                  <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{new Date(m.created_at).toLocaleDateString()}</span>
                  {m.urn && <span className="truncate max-w-[200px]">{m.urn}</span>}
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default MemorySearch;
