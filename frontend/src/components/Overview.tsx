import React, { useState, useEffect } from 'react';
import { 
  ArrowUpRight, 
  Database, 
  Activity, 
  Clock, 
  ShieldAlert, 
  Key, 
  CheckCircle,
  Network
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie
} from 'recharts';

interface OverviewProps {
  data: any;
}

export const Overview: React.FC<OverviewProps> = ({ data }) => {
  const [historicalData, setHistoricalData] = useState<any[]>([]);

  // Accumulate throughput data points for the live scrolling chart
  useEffect(() => {
    if (data && data.overview) {
      const now = new Date();
      const timeStr = now.toTimeString().split(' ')[0].substring(3); // "HH:MM"
      
      setHistoricalData(prev => {
        const next = [...prev, {
          time: timeStr,
          rps: data.overview.requests_per_sec || 0,
          latency: data.overview.average_latency_ms || 0,
          hits: data.overview.cache_hits || 0,
          misses: data.overview.cache_misses || 0,
        }];
        // Keep last 15 data points
        if (next.length > 15) {
          next.shift();
        }
        return next;
      });
    }
  }, [data]);

  const overview = data?.overview || {
    total_requests: 0,
    cache_hits: 0,
    cache_misses: 0,
    cache_ratio: 0,
    rate_limited_requests: 0,
    average_latency_ms: 0,
    redis_memory_usage_bytes: 0,
    requests_per_sec: 0
  };

  const system = data?.system || {
    cpu_percent: 0,
    memory_percent: 0,
    db_latency_ms: 0,
    redis_latency_ms: 0
  };

  const recentLogs = data?.recent_logs || [];

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const statCards = [
    { 
      title: 'Throughput', 
      value: `${overview.requests_per_sec} RPS`, 
      sub: 'Live requests per second',
      icon: Network, 
      color: 'text-blue-500 bg-blue-500/10',
      glow: 'glow-card-blue'
    },
    { 
      title: 'Total Requests', 
      value: overview.total_requests.toLocaleString(), 
      sub: `Hits: ${overview.cache_hits} / Misses: ${overview.cache_misses}`,
      icon: Activity, 
      color: 'text-violet-500 bg-violet-500/10',
      glow: 'glow-card-violet'
    },
    { 
      title: 'Cache Hit Ratio', 
      value: `${overview.cache_ratio}%`, 
      sub: 'Served from Redis cache',
      icon: Database, 
      color: 'text-emerald-500 bg-emerald-500/10',
      glow: 'glow-card-emerald'
    },
    { 
      title: 'Avg Response Time', 
      value: `${overview.average_latency_ms} ms`, 
      sub: 'Across active APIs',
      icon: Clock, 
      color: 'text-amber-500 bg-amber-500/10',
      glow: ''
    },
    { 
      title: 'Rate-Limited Req.', 
      value: overview.rate_limited_requests.toLocaleString(), 
      sub: 'HTTP 429 violations',
      icon: ShieldAlert, 
      color: 'text-red-500 bg-red-500/10',
      glow: ''
    },
    { 
      title: 'Redis Cache Memory', 
      value: formatBytes(overview.redis_memory_usage_bytes), 
      sub: 'Used in-memory store',
      icon: Key, 
      color: 'text-purple-500 bg-purple-500/10',
      glow: ''
    }
  ];

  // Pie chart cache hits data
  const cachePieData = [
    { name: 'Cache Hits', value: overview.cache_hits, color: '#10b981' },
    { name: 'Cache Misses', value: overview.cache_misses, color: '#3b82f6' }
  ];

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {statCards.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <div 
              key={i} 
              className={`glass-panel p-6 rounded-xl flex items-start justify-between relative overflow-hidden transition-all duration-300 hover:-translate-y-0.5 ${stat.glow}`}
            >
              <div className="space-y-2">
                <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">{stat.title}</p>
                <h3 className="text-3xl font-bold tracking-tight">{stat.value}</h3>
                <p className="text-xs text-zinc-400 font-mono">{stat.sub}</p>
              </div>
              <div className={`p-3 rounded-lg ${stat.color}`}>
                <Icon className="h-6 w-6" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Live Throughput Area Chart */}
        <div className="glass-panel p-6 rounded-xl lg:col-span-2 space-y-4">
          <div>
            <h4 className="text-base font-semibold">Live Traffic Engine (RPS)</h4>
            <p className="text-xs text-zinc-500">Real-time throughput metrics rolling line graph</p>
          </div>
          
          <div className="h-64">
            {historicalData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={historicalData}>
                  <defs>
                    <linearGradient id="colorRps" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="time" stroke="#52525b" fontSize={11} tickLine={false} />
                  <YAxis stroke="#52525b" fontSize={11} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ 
                      background: 'rgba(9, 9, 11, 0.9)', 
                      borderColor: 'rgba(255,255,255,0.08)',
                      borderRadius: '8px',
                      color: '#f4f4f5'
                    }}
                  />
                  <Area type="monotone" dataKey="rps" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorRps)" name="Requests/sec" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-zinc-500">
                Awaiting telemetry signals...
              </div>
            )}
          </div>
        </div>

        {/* Cache hit proportion chart */}
        <div className="glass-panel p-6 rounded-xl space-y-4 flex flex-col justify-between">
          <div>
            <h4 className="text-base font-semibold">Cache Performance Ratio</h4>
            <p className="text-xs text-zinc-500">Visual mapping of hit vs miss distributions</p>
          </div>

          <div className="h-44 relative flex items-center justify-center">
            {overview.total_requests > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={cachePieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {cachePieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ 
                      background: 'rgba(9, 9, 11, 0.9)', 
                      borderColor: 'rgba(255,255,255,0.08)',
                      borderRadius: '8px',
                      color: '#f4f4f5'
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-sm text-zinc-500">No requests recorded</div>
            )}
            {overview.total_requests > 0 && (
              <div className="absolute flex flex-col items-center justify-center">
                <span className="text-2xl font-bold">{overview.cache_ratio}%</span>
                <span className="text-[10px] uppercase tracking-wider text-zinc-500">Hit Rate</span>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center space-x-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
                <span className="text-zinc-500">Hits (Fast Redis responses)</span>
              </div>
              <span className="font-semibold">{overview.cache_hits.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center space-x-1.5">
                <span className="h-2 w-2 rounded-full bg-blue-500"></span>
                <span className="text-zinc-500">Misses (Database queries)</span>
              </div>
              <span className="font-semibold">{overview.cache_misses.toLocaleString()}</span>
            </div>
          </div>
        </div>

      </div>

      {/* Recent Request Feed */}
      <div className="glass-panel p-6 rounded-xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-base font-semibold">Live Telemetry Streams</h4>
            <p className="text-xs text-zinc-500">Recent API logs passing through VelocityShield filters</p>
          </div>
          <span className="text-xs bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2 py-1 rounded font-medium">
            Real-time feed
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-500 font-medium">
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">Path</th>
                <th className="py-3 px-4">Client IP</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Response Time</th>
                <th className="py-3 px-4">Cache Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/40">
              {recentLogs.map((log: any) => (
                <tr key={log.id} className="hover:bg-zinc-850/40 transition-colors">
                  <td className="py-3 px-4 font-mono font-bold">
                    <span className={`px-2 py-0.5 rounded text-xs ${
                      log.method === 'GET' ? 'text-blue-400 bg-blue-500/10' :
                      log.method === 'POST' ? 'text-violet-400 bg-violet-500/10' : 'text-zinc-400 bg-zinc-500/10'
                    }`}>
                      {log.method}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-zinc-300 max-w-xs truncate">{log.path}</td>
                  <td className="py-3 px-4 font-mono text-zinc-400 text-xs">{log.client_ip}</td>
                  <td className="py-3 px-4">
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
                  <td className="py-3 px-4 font-mono font-medium">{log.response_time_ms} ms</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                      log.cache_hit 
                        ? 'text-emerald-400 bg-emerald-500/10 glow-success bg-opacity-20' 
                        : 'text-blue-400 bg-blue-500/10'
                    }`}>
                      {log.cache_hit ? 'HIT' : 'MISS'}
                    </span>
                  </td>
                </tr>
              ))}
              {recentLogs.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-zinc-500">
                    No requests detected. Query the endpoints (e.g. GET /api/products) to trigger metrics.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
