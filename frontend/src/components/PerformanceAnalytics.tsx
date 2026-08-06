import React, { useState, useEffect } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area,
  Legend
} from 'recharts';
import { 
  Zap, 
  Clock, 
  ChevronDown, 
  BarChart3, 
  Activity, 
  FileSpreadsheet,
  RefreshCw
} from 'lucide-react';

export const PerformanceAnalytics: React.FC = () => {
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/analytics');
      if (res.ok) {
        const data = await res.json();
        setAnalytics(data);
      }
    } catch (e) {
      console.error('Failed to fetch analytics metrics:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const percentiles = analytics?.latency_percentiles || { p50: 0, p95: 0, p99: 0, avg: 0 };
  const rankings = analytics?.endpoint_rankings || [];
  const timeline = analytics?.traffic_timeline || [];

  // Format timestamp bucket
  const formatBucketTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return isoString;
    }
  };

  const formattedTimeline = timeline.map((item: any) => ({
    ...item,
    time: formatBucketTime(item.timestamp)
  }));

  const latencyCards = [
    { title: 'P50 Latency (Median)', value: `${percentiles.p50} ms`, sub: '50% of requests are faster than this', color: 'border-emerald-500/20 text-emerald-400 bg-emerald-500/5' },
    { title: 'P95 Latency (Tail)', value: `${percentiles.p95} ms`, sub: '95% of requests are faster than this', color: 'border-amber-500/20 text-amber-400 bg-amber-500/5' },
    { title: 'P99 Latency (Outliers)', value: `${percentiles.p99} ms`, sub: 'Heavy load bottleneck limit', color: 'border-red-500/20 text-red-400 bg-red-500/5' },
    { title: 'Average Latency', value: `${percentiles.avg} ms`, sub: 'Simple arithmetic mean', color: 'border-blue-500/20 text-blue-400 bg-blue-500/5' }
  ];

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* CSV Export Button Row */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold">Latency Profiles</h3>
          <p className="text-xs text-zinc-500 font-medium">Aggregated database transaction execution times</p>
        </div>
        <div className="flex space-x-2">
          <button
            onClick={fetchAnalytics}
            className="p-2 border border-zinc-800 hover:bg-zinc-900 rounded-lg text-zinc-400 hover:text-zinc-200 transition-colors inline-flex items-center space-x-1.5 text-xs cursor-pointer"
          >
            <RefreshCw className="h-4.5 w-4.5" />
            <span>Sync</span>
          </button>
          
          <a
            href="/api/export/csv"
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold inline-flex items-center space-x-1.5 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="h-4.5 w-4.5" />
            <span>Export CSV</span>
          </a>
        </div>
      </div>

      {/* Latency Percentile Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {latencyCards.map((card, i) => (
          <div key={i} className={`border rounded-xl p-6 space-y-2 glass-panel ${card.color}`}>
            <span className="text-xs font-medium uppercase font-mono block tracking-wider">{card.title}</span>
            <h3 className="text-3xl font-extrabold tracking-tight">{card.value}</h3>
            <p className="text-[10px] text-zinc-400 font-mono">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Main breakdown graph grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Latency histogram per endpoint */}
        <div className="glass-panel p-6 rounded-xl lg:col-span-2 space-y-4">
          <div>
            <h4 className="text-sm font-semibold">Latency breakdown per Endpoint (ms)</h4>
            <p className="text-xs text-zinc-500">Median vs peak comparison across endpoints</p>
          </div>

          <div className="h-72">
            {rankings.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rankings}>
                  <XAxis dataKey="path" stroke="#52525b" fontSize={10} tickLine={false} />
                  <YAxis stroke="#52525b" fontSize={11} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ 
                      background: 'rgba(9, 9, 11, 0.9)', 
                      borderColor: 'rgba(255,255,255,0.08)',
                      borderRadius: '8px',
                      color: '#f4f4f5'
                    }}
                  />
                  <Legend verticalAlign="top" height={36} fontSize={12} iconType="circle" />
                  <Bar dataKey="p50_ms" fill="#10b981" fillOpacity={0.8} radius={[4, 4, 0, 0]} name="P50 Latency" />
                  <Bar dataKey="p95_ms" fill="#f59e0b" fillOpacity={0.8} radius={[4, 4, 0, 0]} name="P95 Latency" />
                  <Bar dataKey="p99_ms" fill="#ef4444" fillOpacity={0.8} radius={[4, 4, 0, 0]} name="P99 Latency" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-zinc-500">
                Awaiting telemetry logs...
              </div>
            )}
          </div>
        </div>

        {/* Requests by hour line graph */}
        <div className="glass-panel p-6 rounded-xl space-y-4">
          <div>
            <h4 className="text-sm font-semibold">Historical Request Load Volume</h4>
            <p className="text-xs text-zinc-500">Request hit patterns over past 24 hours</p>
          </div>

          <div className="h-72">
            {formattedTimeline.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={formattedTimeline}>
                  <XAxis dataKey="time" stroke="#52525b" fontSize={10} tickLine={false} />
                  <YAxis stroke="#52525b" fontSize={10} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ 
                      background: 'rgba(9, 9, 11, 0.9)', 
                      borderColor: 'rgba(255,255,255,0.08)',
                      borderRadius: '8px',
                      color: '#f4f4f5'
                    }}
                  />
                  <Area type="monotone" dataKey="requests" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.05} strokeWidth={2} name="Total requests" />
                  <Area type="monotone" dataKey="hits" stroke="#10b981" fill="#10b981" fillOpacity={0.05} strokeWidth={1.5} name="Cache Hits" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-zinc-500">
                No historical timeline data seeded
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Latency endpoint rankings table */}
      <div className="glass-panel p-6 rounded-xl space-y-4">
        <div>
          <h4 className="text-base font-semibold">Endpoint Latency Rankings</h4>
          <p className="text-xs text-zinc-500">Ordered by highest average processing delay</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-500 font-medium">
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">Endpoint Path</th>
                <th className="py-3 px-4 text-center">Requests Count</th>
                <th className="py-3 px-4 text-right">Avg Latency</th>
                <th className="py-3 px-4 text-right">P50</th>
                <th className="py-3 px-4 text-right">P95</th>
                <th className="py-3 px-4 text-right">P99</th>
                <th className="py-3 px-4 text-right">Peak Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/40 font-mono text-xs">
              {rankings.map((row: any, i: number) => (
                <tr key={i} className="hover:bg-zinc-800/10 transition-colors">
                  <td className="py-3.5 px-4">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      row.method === 'GET' ? 'text-blue-400 bg-blue-500/10' : 'text-violet-400 bg-violet-500/10'
                    }`}>
                      {row.method}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-zinc-200 font-medium">{row.path}</td>
                  <td className="py-3.5 px-4 text-center text-zinc-400 font-semibold">{row.request_count}</td>
                  <td className="py-3.5 px-4 text-right text-zinc-300 font-semibold">{row.avg_latency_ms} ms</td>
                  <td className="py-3.5 px-4 text-right text-emerald-400">{row.p50_ms} ms</td>
                  <td className="py-3.5 px-4 text-right text-amber-400">{row.p95_ms} ms</td>
                  <td className="py-3.5 px-4 text-right text-red-400 font-bold">{row.p99_ms} ms</td>
                  <td className="py-3.5 px-4 text-right text-zinc-400">{row.max_latency_ms} ms</td>
                </tr>
              ))}
              {rankings.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-zinc-500 italic">
                    No endpoint metrics tracked yet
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
