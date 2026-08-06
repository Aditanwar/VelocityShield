import React, { useState, useEffect } from 'react';
import { 
  Database, 
  Trash2, 
  RefreshCw, 
  Search, 
  Eye, 
  ZapOff, 
  X, 
  Clock, 
  FileJson 
} from 'lucide-react';

export const CacheManagement: React.FC = () => {
  const [stats, setStats] = useState<any>(null);
  const [keys, setKeys] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [viewingPayload, setViewingPayload] = useState<any | null>(null);
  const [viewingLoading, setViewingLoading] = useState(false);

  const fetchCacheData = async () => {
    setLoading(true);
    try {
      // Fetch stats
      const statsRes = await fetch('/cache/stats');
      if (statsRes.ok) {
        const statsData = await statsRes.ok ? await statsRes.json() : null;
        setStats(statsData);
      }

      // Fetch keys
      const keysRes = await fetch('/cache/keys');
      if (keysRes.ok) {
        const keysData = await keysRes.json();
        setKeys(keysData);
      }
    } catch (e) {
      console.error('Failed to load cache registry data:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCacheData();
  }, []);

  const handleDeleteKey = async (key: string) => {
    if (!confirm(`Are you sure you want to invalidate cache key: \n${key}?`)) return;
    
    try {
      const res = await fetch(`/cache/key?key=${encodeURIComponent(key)}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        fetchCacheData();
      }
    } catch (e) {
      console.error('Failed to delete cache key:', e);
    }
  };

  const handleFlushCache = async () => {
    if (!confirm('DANGER: This will flush ALL endpoints cached in Redis. Proceed?')) return;
    
    try {
      const res = await fetch('/cache/flush', {
        method: 'POST'
      });
      if (res.ok) {
        fetchCacheData();
      }
    } catch (e) {
      console.error('Failed to flush cache:', e);
    }
  };

  const handleViewPayload = async (key: string) => {
    setViewingLoading(true);
    setViewingPayload(null);
    try {
      const res = await fetch(`/cache/view?key=${encodeURIComponent(key)}`);
      if (res.ok) {
        const data = await res.json();
        setViewingPayload(data);
      }
    } catch (e) {
      console.error('Failed to load cache payload:', e);
    } finally {
      setViewingLoading(false);
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const filteredKeys = keys.filter(k => 
    k.key.toLowerCase().includes(search.toLowerCase()) || 
    k.endpoint.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Overview stats panel */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="glass-panel p-6 rounded-xl space-y-1">
            <span className="text-xs text-zinc-500 font-medium block">Total Redis Cache Keys</span>
            <span className="text-3xl font-extrabold text-blue-500">{stats.total_keys}</span>
            <span className="text-[10px] text-zinc-500 block">Registered GET endpoints</span>
          </div>
          <div className="glass-panel p-6 rounded-xl space-y-1">
            <span className="text-xs text-zinc-500 font-medium block">Cache Hit Efficiency</span>
            <span className="text-3xl font-extrabold text-emerald-500">{stats.hit_ratio}%</span>
            <span className="text-[10px] text-zinc-500 block">Served without querying PostgreSQL</span>
          </div>
          <div className="glass-panel p-6 rounded-xl space-y-1">
            <span className="text-xs text-zinc-500 font-medium block">Cache Telemetry Stats</span>
            <span className="text-lg font-bold block mt-1.5">
              Hits: <span className="text-emerald-500">{stats.hits}</span> / Misses: <span className="text-blue-500">{stats.misses}</span>
            </span>
            <span className="text-[10px] text-zinc-500 block">Total execution count</span>
          </div>
          <div className="glass-panel p-6 rounded-xl space-y-1">
            <span className="text-xs text-zinc-500 font-medium block">In-Memory Allocated Storage</span>
            <span className="text-3xl font-extrabold text-purple-500">{stats.used_memory_human}</span>
            <span className="text-[10px] text-zinc-500 block">Used Redis memory heap</span>
          </div>
        </div>
      )}

      {/* Control panel & Table */}
      <div className="glass-panel p-6 rounded-xl space-y-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div>
            <h4 className="text-base font-semibold">Active In-Memory Cache Registry</h4>
            <p className="text-xs text-zinc-500">Live response templates currently cached in Redis memory keys</p>
          </div>

          <div className="flex items-center space-x-3 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <Search className="absolute left-3 top-2.5 h-4.5 w-4.5 text-zinc-500" />
              <input
                type="text"
                placeholder="Filter cache keys..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-zinc-900/50 border border-zinc-800 rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
            
            <button
              onClick={fetchCacheData}
              className="p-2 border border-zinc-800 hover:bg-zinc-900 text-zinc-400 hover:text-zinc-200 rounded-lg transition-colors cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className="h-4.5 w-4.5" />
            </button>

            <button
              onClick={handleFlushCache}
              className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-sm font-semibold inline-flex items-center space-x-2 transition-colors shadow-lg shadow-red-500/10 cursor-pointer"
            >
              <ZapOff className="h-4 w-4" />
              <span>Flush Cache</span>
            </button>
          </div>
        </div>

        {/* Cache Keys Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-500 font-medium">
                <th className="py-3.5 px-4">Method</th>
                <th className="py-3.5 px-4">Cached Endpoint</th>
                <th className="py-3.5 px-4">API Key context</th>
                <th className="py-3.5 px-4">Allocated size</th>
                <th className="py-3.5 px-4">Time To Live (TTL)</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/40">
              {loading && keys.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-zinc-500">
                    <div className="flex justify-center items-center space-x-2">
                      <div className="h-4 w-4 border-2 border-t-transparent border-blue-500 rounded-full animate-spin"></div>
                      <span>Scanning Redis keys...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredKeys.map((k, i) => (
                <tr key={i} className="hover:bg-zinc-800/10 transition-colors">
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold text-blue-400 bg-blue-500/10">
                      {k.method}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-zinc-200">
                    <div>{k.endpoint}</div>
                    {k.query_params && (
                      <div className="text-[10px] text-zinc-500 mt-0.5">Parameters: ?{k.query_params}</div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-mono text-zinc-400">
                    {k.api_key === 'none' ? 'Global client' : `Key: ${k.api_key.substring(0, 10)}...`}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-mono text-zinc-400">
                    {formatBytes(k.size_bytes)}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center space-x-1.5 text-xs font-mono text-zinc-300">
                      <Clock className="h-3.5 w-3.5 text-blue-500" />
                      <span>{k.ttl}s</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right space-x-2">
                    <button
                      onClick={() => handleViewPayload(k.key)}
                      className="p-1 border border-zinc-800 hover:bg-zinc-850 text-zinc-400 hover:text-zinc-100 rounded text-xs cursor-pointer"
                      title="Inspect Payload"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteKey(k.key)}
                      className="p-1 border border-zinc-800 hover:bg-red-950/20 hover:text-red-400 text-zinc-500 rounded text-xs cursor-pointer"
                      title="Delete Key"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && filteredKeys.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-sm text-zinc-500">
                    No active cache keys registered in Redis memory.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payload Modal */}
      {viewingPayload && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="w-full max-w-2xl bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl p-6 flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4 mb-4">
              <div className="flex items-center space-x-2">
                <FileJson className="h-5 w-5 text-blue-500" />
                <h4 className="text-md font-bold">Inspect In-Memory Cache Key</h4>
              </div>
              <button
                onClick={() => setViewingPayload(null)}
                className="p-1 hover:bg-zinc-900 border border-zinc-800 rounded text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto pr-2 flex-1">
              <div className="grid grid-cols-2 gap-4 text-xs font-mono bg-zinc-900/40 p-4 rounded-lg border border-zinc-800/60">
                <div>
                  <span className="text-zinc-500 block">HTTP Status:</span>
                  <span className="text-emerald-400 font-semibold">{viewingPayload.status_code}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block">Content-Type:</span>
                  <span className="text-zinc-300">{viewingPayload.content_type}</span>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-xs text-zinc-500 font-mono">Response Payload Content</span>
                <pre className="bg-zinc-900 p-4 rounded-lg text-xs font-mono text-zinc-300 max-h-96 overflow-y-auto border border-zinc-800/80">
                  {typeof viewingPayload.payload === 'object' 
                    ? JSON.stringify(viewingPayload.payload, null, 2) 
                    : viewingPayload.payload}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
