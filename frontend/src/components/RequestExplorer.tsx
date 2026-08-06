import React, { useState, useEffect } from 'react';
import { 
  Search, 
  RotateCw, 
  ChevronLeft, 
  ChevronRight, 
  Play, 
  Eye, 
  X,
  FileCode,
  Globe
} from 'lucide-react';

export const RequestExplorer: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [method, setMethod] = useState('');
  const [status, setStatus] = useState('');
  const [cacheHit, setCacheHit] = useState('');
  const [selectedLog, setSelectedLog] = useState<any | null>(null);
  const [replayLoading, setReplayLoading] = useState(false);
  const [replayResult, setReplayResult] = useState<any | null>(null);

  const limit = 15;

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const skip = (page - 1) * limit;
      let url = `/api/logs?skip=${skip}&limit=${limit}&search=${encodeURIComponent(search)}`;
      if (method) url += `&method=${method}`;
      if (status) url += `&status_code=${status}`;
      if (cacheHit !== '') url += `&cache_hit=${cacheHit === 'true'}`;

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs);
        setTotal(data.total);
      }
    } catch (e) {
      console.error('Failed to fetch request logs:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [page, method, status, cacheHit]);

  // Debounced search trigger
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setPage(1);
      fetchLogs();
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [search]);

  const handleReplay = async (logId: number) => {
    setReplayLoading(true);
    setReplayResult(null);
    try {
      const res = await fetch(`/api/logs/${logId}/replay`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        setReplayResult(data);
      } else {
        const err = await res.json();
        setReplayResult({ error: err.detail || 'Replay execution failed' });
      }
    } catch (e: any) {
      setReplayResult({ error: e.message || 'Network communication failure' });
    } finally {
      setReplayLoading(false);
    }
  };

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="space-y-6 animate-fadeIn relative">
      {/* Filtering and search panel */}
      <div className="glass-panel p-6 rounded-xl space-y-4">
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3 top-2.5 h-4.5 w-4.5 text-zinc-500" />
            <input
              type="text"
              placeholder="Search client IP, path..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-zinc-900/50 border border-zinc-800 rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          <div className="flex flex-wrap gap-3 w-full md:w-auto">
            {/* Method Filter */}
            <select
              value={method}
              onChange={(e) => { setMethod(e.target.value); setPage(1); }}
              className="bg-zinc-900/50 border border-zinc-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
            >
              <option value="">All Methods</option>
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
              <option value="DELETE">DELETE</option>
            </select>

            {/* Status Code Filter */}
            <select
              value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
              className="bg-zinc-900/50 border border-zinc-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
            >
              <option value="">All Statuses</option>
              <option value="200">200 OK</option>
              <option value="201">201 Created</option>
              <option value="400">400 Bad Request</option>
              <option value="429">429 Rate Limited</option>
              <option value="500">500 Server Error</option>
            </select>

            {/* Cache Filter */}
            <select
              value={cacheHit}
              onChange={(e) => { setCacheHit(e.target.value); setPage(1); }}
              className="bg-zinc-900/50 border border-zinc-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
            >
              <option value="">All Cache States</option>
              <option value="true">Cache HIT</option>
              <option value="false">Cache MISS</option>
            </select>

            <button
              onClick={fetchLogs}
              className="p-2 border border-zinc-800 hover:bg-zinc-900 rounded-lg text-zinc-400 hover:text-zinc-100 transition-colors"
            >
              <RotateCw className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Request grid */}
      <div className="glass-panel rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-500 font-medium">
                <th className="py-3.5 px-6">Timestamp</th>
                <th className="py-3.5 px-6">Method</th>
                <th className="py-3.5 px-6">Path</th>
                <th className="py-3.5 px-6">Client IP</th>
                <th className="py-3.5 px-6">Response Time</th>
                <th className="py-3.5 px-6">Cache Status</th>
                <th className="py-3.5 px-6">Status</th>
                <th className="py-3.5 px-6 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/40">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-zinc-500">
                    <div className="flex justify-center items-center space-x-2">
                      <div className="h-4 w-4 border-2 border-t-transparent border-blue-500 rounded-full animate-spin"></div>
                      <span>Retrieving transactions...</span>
                    </div>
                  </td>
                </tr>
              ) : logs.map((log) => (
                <tr key={log.id} className="hover:bg-zinc-800/20 transition-colors">
                  <td className="py-3.5 px-6 text-xs text-zinc-400 font-mono">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </td>
                  <td className="py-3.5 px-6">
                    <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                      log.method === 'GET' ? 'text-blue-400 bg-blue-500/10' :
                      log.method === 'POST' ? 'text-violet-400 bg-violet-500/10' : 'text-zinc-400 bg-zinc-500/10'
                    }`}>
                      {log.method}
                    </span>
                  </td>
                  <td className="py-3.5 px-6 font-mono text-zinc-300 max-w-xs truncate">{log.path}</td>
                  <td className="py-3.5 px-6 font-mono text-zinc-400 text-xs">{log.client_ip}</td>
                  <td className="py-3.5 px-6 font-mono font-medium">{log.response_time_ms} ms</td>
                  <td className="py-3.5 px-6">
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                      log.cache_hit 
                        ? 'text-emerald-400 bg-emerald-500/10 glow-success bg-opacity-10' 
                        : 'text-blue-400 bg-blue-500/10'
                    }`}>
                      {log.cache_hit ? 'HIT' : 'MISS'}
                    </span>
                  </td>
                  <td className="py-3.5 px-6">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                      log.status_code >= 200 && log.status_code < 300 
                        ? 'text-emerald-400 bg-emerald-500/10' 
                        : log.status_code === 429 
                          ? 'text-red-400 bg-red-500/10 animate-pulse' 
                          : 'text-amber-400 bg-amber-500/10'
                    }`}>
                      {log.status_code}
                    </span>
                  </td>
                  <td className="py-3.5 px-6 text-right">
                    <button
                      onClick={() => { setSelectedLog(log); setReplayResult(null); }}
                      className="p-1 border border-zinc-800 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 rounded transition-colors inline-flex items-center space-x-1 text-xs cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Inspect</span>
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && logs.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-sm text-zinc-500">
                    No transactions matched search criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Row */}
        <div className="p-4 border-t border-zinc-800 flex items-center justify-between text-sm text-zinc-400 bg-zinc-900/20">
          <span>
            Showing page <strong className="text-zinc-200">{page}</strong> of <strong className="text-zinc-200">{totalPages}</strong> ({total} total logs)
          </span>
          <div className="flex space-x-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-2 border border-zinc-800 rounded-lg hover:bg-zinc-800 disabled:opacity-40 disabled:hover:bg-transparent transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4.5 w-4.5" />
            </button>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="p-2 border border-zinc-800 rounded-lg hover:bg-zinc-800 disabled:opacity-40 disabled:hover:bg-transparent transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Drawer / Replay detail inspection */}
      {selectedLog && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex justify-end animate-fadeIn">
          <div className="w-full max-w-2xl bg-zinc-950 border-l border-zinc-800 h-full p-8 overflow-y-auto flex flex-col space-y-6 relative shadow-2xl">
            
            {/* Header */}
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center space-x-2">
                <FileCode className="h-5 w-5 text-blue-500" />
                <h4 className="text-lg font-bold">Inspect Transaction #{selectedLog.id}</h4>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="p-1.5 border border-zinc-800 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 transition-all cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Request Summary Cards */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-zinc-900/40 border border-zinc-800/60 p-4 rounded-lg">
                <span className="text-xs text-zinc-500 uppercase font-mono font-medium block">Endpoint Endpoint</span>
                <span className="font-mono text-sm font-bold text-zinc-200 mt-1 flex items-center space-x-1.5">
                  <span className={`px-1.5 py-0.5 rounded text-[10px] ${
                    selectedLog.method === 'GET' ? 'text-blue-400 bg-blue-500/10' : 'text-violet-400 bg-violet-500/10'
                  }`}>
                    {selectedLog.method}
                  </span>
                  <span>{selectedLog.path}</span>
                </span>
              </div>
              
              <div className="bg-zinc-900/40 border border-zinc-800/60 p-4 rounded-lg">
                <span className="text-xs text-zinc-500 uppercase font-mono font-medium block">Client Address</span>
                <span className="font-mono text-sm font-bold text-zinc-200 mt-1 flex items-center space-x-1">
                  <Globe className="h-3.5 w-3.5 text-zinc-500" />
                  <span>{selectedLog.client_ip}</span>
                </span>
              </div>

              <div className="bg-zinc-900/40 border border-zinc-800/60 p-4 rounded-lg">
                <span className="text-xs text-zinc-500 uppercase font-mono font-medium block">Latency Time</span>
                <span className="font-mono text-sm font-bold text-zinc-200 mt-1">
                  {selectedLog.response_time_ms} ms
                </span>
              </div>

              <div className="bg-zinc-900/40 border border-zinc-800/60 p-4 rounded-lg">
                <span className="text-xs text-zinc-500 uppercase font-mono font-medium block">Cache Hit/Miss</span>
                <span className={`text-sm font-bold mt-1 block ${selectedLog.cache_hit ? 'text-emerald-400' : 'text-blue-400'}`}>
                  {selectedLog.cache_hit ? 'Cache Hit (Served by Redis)' : 'Cache Miss (Routed to PostgreSQL)'}
                </span>
              </div>
            </div>

            {/* Replay action panel */}
            <div className="bg-blue-500/5 border border-blue-500/20 p-6 rounded-lg space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h5 className="text-sm font-semibold text-blue-400">Request Replay Engine</h5>
                  <p className="text-xs text-zinc-500">Re-trigger this API log directly from VelocityShield middleware</p>
                </div>
                <button
                  onClick={() => handleReplay(selectedLog.id)}
                  disabled={replayLoading}
                  className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-sm font-semibold inline-flex items-center space-x-2 disabled:opacity-50 transition-colors shadow-lg shadow-blue-500/10 cursor-pointer"
                >
                  {replayLoading ? (
                    <div className="h-4 w-4 border-2 border-t-transparent border-white rounded-full animate-spin"></div>
                  ) : (
                    <Play className="h-4 w-4 fill-white" />
                  )}
                  <span>{replayLoading ? 'Executing...' : 'Replay Request'}</span>
                </button>
              </div>

              {replayResult && (
                <div className="bg-zinc-950 border border-zinc-800 p-4 rounded-lg space-y-3 animate-fadeIn">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-zinc-500">Execution Status:</span>
                    <span className={`px-2 py-0.5 rounded font-bold ${
                      replayResult.status_code >= 200 && replayResult.status_code < 300 
                        ? 'text-emerald-400 bg-emerald-500/10' 
                        : 'text-red-400 bg-red-500/10'
                    }`}>
                      {replayResult.status_code || 'ERROR'}
                    </span>
                  </div>
                  
                  {replayResult.headers && (
                    <div className="space-y-1">
                      <span className="text-xs text-zinc-500 block">Performance Headers:</span>
                      <div className="bg-zinc-900 p-2 rounded text-xs font-mono max-h-24 overflow-y-auto space-y-1">
                        <div><span className="text-blue-400">X-Cache:</span> {replayResult.headers['x-cache']}</div>
                        <div><span className="text-blue-400">X-VelocityShield-Latency-MS:</span> {replayResult.headers['x-velocityshield-latency-ms']} ms</div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1">
                    <span className="text-xs text-zinc-500 block">Payload Result:</span>
                    <pre className="bg-zinc-900 p-3 rounded text-xs font-mono text-zinc-300 max-h-60 overflow-y-auto">
                      {typeof replayResult.payload === 'object' 
                        ? JSON.stringify(replayResult.payload, null, 2) 
                        : replayResult.payload || JSON.stringify(replayResult, null, 2)}
                    </pre>
                  </div>
                </div>
              )}
            </div>

            {/* Payloads Inspector (original payload logs) */}
            <div className="space-y-4 flex-1">
              <h5 className="text-sm font-semibold border-b border-zinc-800 pb-2">Payload Metadata</h5>
              
              {/* Request Payload */}
              <div className="space-y-1">
                <span className="text-xs text-zinc-500 font-mono">Request Payload</span>
                <pre className="bg-zinc-900/60 border border-zinc-800/80 p-3 rounded-lg text-xs font-mono text-zinc-400 max-h-40 overflow-y-auto">
                  {selectedLog.request_payload 
                    ? JSON.stringify(JSON.parse(selectedLog.request_payload), null, 2) 
                    : '[No request payload data recorded]'}
                </pre>
              </div>

              {/* Response Payload */}
              <div className="space-y-1">
                <span className="text-xs text-zinc-500 font-mono">Original Response Payload</span>
                <pre className="bg-zinc-900/60 border border-zinc-800/80 p-3 rounded-lg text-xs font-mono text-zinc-400 max-h-60 overflow-y-auto">
                  {selectedLog.response_payload 
                    ? (() => {
                        try {
                          return JSON.stringify(JSON.parse(selectedLog.response_payload), null, 2);
                        } catch (e) {
                          return selectedLog.response_payload;
                        }
                      })()
                    : '[No response payload data recorded]'}
                </pre>
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
};
