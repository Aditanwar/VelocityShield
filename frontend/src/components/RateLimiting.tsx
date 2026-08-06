import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, 
  UserCheck, 
  Trash2, 
  Plus, 
  RefreshCw, 
  Activity, 
  Flame, 
  CheckCircle,
  Network
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';

export const RateLimiting: React.FC = () => {
  const [stats, setStats] = useState<any>(null);
  const [whitelist, setWhitelist] = useState<string[]>([]);
  const [newIp, setNewIp] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchRateLimitingData = async () => {
    setLoading(true);
    try {
      const statsRes = await fetch('/rate-limit/stats');
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
      }

      const listRes = await fetch('/rate-limit/whitelist');
      if (listRes.ok) {
        const listData = await listRes.json();
        setWhitelist(listData);
      }
    } catch (e) {
      console.error('Failed to load rate limiting stats:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRateLimitingData();
  }, []);

  const handleAddWhitelist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIp.trim()) return;

    try {
      const res = await fetch('/rate-limit/whitelist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip: newIp.trim() }),
      });
      if (res.ok) {
        setNewIp('');
        fetchRateLimitingData();
      }
    } catch (e) {
      console.error('Failed to whitelist IP:', e);
    }
  };

  const handleRemoveWhitelist = async (ip: string) => {
    try {
      const res = await fetch(`/rate-limit/whitelist?ip=${encodeURIComponent(ip)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        fetchRateLimitingData();
      }
    } catch (e) {
      console.error('Failed to remove IP from whitelist:', e);
    }
  };

  const handleResetMetrics = async () => {
    if (!confirm('Are you sure you want to clear all rate limit violation counters?')) return;
    try {
      const res = await fetch('/rate-limit/reset-metrics', {
        method: 'POST',
      });
      if (res.ok) {
        fetchRateLimitingData();
      }
    } catch (e) {
      console.error('Failed to reset rate limit stats:', e);
    }
  };

  const offendersData = stats?.top_offenders || [];
  const activeCounters = stats?.active_counters || [];
  const recentViolations = stats?.recent_violations || [];

  return (
    <div className="space-y-8 animate-fadeIn">
      
      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-panel p-6 rounded-xl space-y-1">
          <span className="text-xs text-zinc-500 font-medium block">Total Blocked Requests</span>
          <span className="text-3xl font-extrabold text-red-500">{stats?.total_violations || 0}</span>
          <span className="text-[10px] text-zinc-500 block">HTTP 429 quota breaches</span>
        </div>
        <div className="glass-panel p-6 rounded-xl space-y-1">
          <span className="text-xs text-zinc-500 font-medium block">Active Window Clients</span>
          <span className="text-3xl font-extrabold text-blue-500">{activeCounters.length}</span>
          <span className="text-[10px] text-zinc-500 block">IP keys currently storing rolling history</span>
        </div>
        <div className="glass-panel p-6 rounded-xl space-y-1">
          <span className="text-xs text-zinc-500 font-medium block">Whitelisted Clients</span>
          <span className="text-3xl font-extrabold text-emerald-500">{whitelist.length}</span>
          <span className="text-[10px] text-zinc-500 block">Bypass rules configured</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Whitelist and Admin Control */}
        <div className="glass-panel p-6 rounded-xl space-y-6 flex flex-col justify-between">
          <div className="space-y-4">
            <div>
              <h4 className="text-base font-semibold">IP Whitelist Manager</h4>
              <p className="text-xs text-zinc-500">Configure client IP bypass limits</p>
            </div>

            {/* Add IP */}
            <form onSubmit={handleAddWhitelist} className="flex space-x-2">
              <input
                type="text"
                placeholder="e.g. 192.168.1.50"
                value={newIp}
                onChange={(e) => setNewIp(e.target.value)}
                className="flex-1 bg-zinc-900/50 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-blue-500 font-mono"
              />
              <button
                type="submit"
                className="bg-blue-600 hover:bg-blue-500 text-white p-2 rounded-lg text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>

            {/* Whitelist Grid */}
            <div className="border border-zinc-800 rounded-lg divide-y divide-zinc-800 max-h-48 overflow-y-auto font-mono text-xs">
              {whitelist.map((ip, i) => (
                <div key={i} className="flex items-center justify-between p-2.5 hover:bg-zinc-900/20">
                  <div className="flex items-center space-x-2 text-zinc-300">
                    <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                    <span>{ip}</span>
                  </div>
                  <button
                    onClick={() => handleRemoveWhitelist(ip)}
                    className="text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {whitelist.length === 0 && (
                <div className="p-4 text-center text-zinc-500 italic">No whitelisted IPs</div>
              )}
            </div>
          </div>

          <div className="border-t border-zinc-800 pt-4 mt-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-500 font-mono">Reset Telemetry Counters:</span>
              <button
                onClick={handleResetMetrics}
                className="p-1.5 border border-zinc-800 text-zinc-400 hover:text-red-400 rounded hover:bg-red-950/20 transition-all text-xs flex items-center space-x-1 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Reset Block logs</span>
              </button>
            </div>
            <button
              onClick={fetchRateLimitingData}
              className="w-full py-2 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-zinc-300 rounded-lg text-xs font-semibold flex items-center justify-center space-x-1 transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Sync Dashboard Data</span>
            </button>
          </div>
        </div>

        {/* Top Offenders Chart */}
        <div className="glass-panel p-6 rounded-xl lg:col-span-2 space-y-4">
          <div>
            <h4 className="text-base font-semibold">Top Rate Limit Breachers</h4>
            <p className="text-xs text-zinc-500">Clients logging the most HTTP 429 blocks</p>
          </div>

          <div className="h-64">
            {offendersData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={offendersData} layout="vertical">
                  <XAxis type="number" stroke="#52525b" fontSize={11} tickLine={false} />
                  <YAxis type="category" dataKey="identifier" stroke="#52525b" fontSize={10} tickLine={false} width={100} />
                  <Tooltip 
                    contentStyle={{ 
                      background: 'rgba(9, 9, 11, 0.9)', 
                      borderColor: 'rgba(255,255,255,0.08)',
                      borderRadius: '8px',
                      color: '#f4f4f5'
                    }}
                  />
                  <Bar dataKey="violations_count" radius={[0, 4, 4, 0]} name="429 Count">
                    {offendersData.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill="#ef4444" fillOpacity={0.8} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-zinc-500">
                No active offenders logged in Redis.
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Grid of active keys and recent logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Active Counters */}
        <div className="glass-panel p-6 rounded-xl space-y-4">
          <div>
            <h4 className="text-base font-semibold">Live Sliding Window Tracking Registry</h4>
            <p className="text-xs text-zinc-500">Clients currently hitting endpoints and their consumption status</p>
          </div>

          <div className="overflow-y-auto max-h-80 border border-zinc-800 rounded-lg text-xs font-mono">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-500 font-medium bg-zinc-900/30">
                  <th className="py-2.5 px-4">Client IP/Key</th>
                  <th className="py-2.5 px-4">Endpoint</th>
                  <th className="py-2.5 px-4 text-center">Requests</th>
                  <th className="py-2.5 px-4 text-right">TTL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/40">
                {activeCounters.map((c: any, i: number) => (
                  <tr key={i} className="hover:bg-zinc-900/10">
                    <td className="py-2.5 px-4 text-zinc-300 max-w-[140px] truncate">{c.identifier}</td>
                    <td className="py-2.5 px-4 text-zinc-400">{c.path}</td>
                    <td className="py-2.5 px-4 text-center">
                      <span className={`px-1.5 py-0.5 rounded font-bold ${
                        c.request_count > 80 ? 'text-red-400 bg-red-500/10' :
                        c.request_count > 50 ? 'text-amber-400 bg-amber-500/10' : 'text-emerald-400 bg-emerald-500/10'
                      }`}>
                        {c.request_count}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right text-zinc-500">{c.ttl}s</td>
                  </tr>
                ))}
                {activeCounters.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-zinc-500 italic">
                      No active sliding windows in Redis
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent block log feed */}
        <div className="glass-panel p-6 rounded-xl space-y-4">
          <div>
            <h4 className="text-base font-semibold">Recent Violations Log</h4>
            <p className="text-xs text-zinc-500">Historical block streams of rejected HTTP 429 requests</p>
          </div>

          <div className="overflow-y-auto max-h-80 space-y-3 pr-2">
            {recentViolations.map((v: any, i: number) => (
              <div key={i} className="bg-red-500/5 border border-red-500/10 rounded-lg p-3 flex items-start justify-between font-mono text-xs animate-fadeIn">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-red-400">BLOCKED</span>
                    <span className="text-zinc-300 font-semibold">{v.ip}</span>
                  </div>
                  <div className="text-zinc-400">
                    Route: <span className="text-zinc-200">{v.path}</span>
                  </div>
                  <div className="text-zinc-500 text-[10px]">
                    Limit: {v.limit} req / {v.window}s
                  </div>
                </div>
                <div className="text-[10px] text-zinc-500">{v.timestamp}</div>
              </div>
            ))}
            {recentViolations.length === 0 && (
              <div className="py-12 text-center text-zinc-500 italic text-sm">
                No rate limit violations detected yet. Let's keep it that way!
              </div>
            )}
          </div>
        </div>

      </div>

    </div>
  );
};
