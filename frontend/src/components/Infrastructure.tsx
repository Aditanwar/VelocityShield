import React, { useState, useEffect } from 'react';
import { 
  Cpu, 
  Database, 
  Key, 
  Terminal, 
  Activity, 
  Clock, 
  RefreshCw,
  Copy,
  Check
} from 'lucide-react';

interface InfrastructureProps {
  systemData: any;
}

export const Infrastructure: React.FC<InfrastructureProps> = ({ systemData }) => {
  const [keysList, setKeysList] = useState<any[]>([]);
  const [keyName, setKeyName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [consoleLogs, setConsoleLogs] = useState<string[]>([]);

  const sys = systemData?.system || {
    cpu_percent: 0,
    memory_percent: 0,
    memory_used_mb: 0,
    uptime_seconds: 0,
    db_latency_ms: 0,
    db_status: 'healthy',
    redis_latency_ms: 0,
    redis_status: 'healthy'
  };

  const fetchKeys = async () => {
    try {
      const res = await fetch('/api/keys');
      if (res.ok) {
        const data = await res.json();
        setKeysList(data);
      }
    } catch (e) {
      console.error('Failed to fetch api keys:', e);
    }
  };

  useEffect(() => {
    fetchKeys();
    // Initialize console simulation logs
    const bootTime = new Date(Date.now() - sys.uptime_seconds * 1000).toLocaleTimeString();
    setConsoleLogs([
      `[${bootTime}] BOOTSTRAP: Initializing VelocityShield engine...`,
      `[${bootTime}] ENVIRONMENT: Production-mode virtualization initialized`,
      `[${bootTime}] DATABASE: Connected to postgres://postgres:5432/velocityshield`,
      `[${bootTime}] CACHE: Pool established at redis://redis:6379/0`,
      `[${new Date().toLocaleTimeString()}] MONITOR: Listening for WebSocket telemetry pings...`,
    ]);
  }, []);

  // Simulate console logs based on system updates
  useEffect(() => {
    if (sys.cpu_percent > 0) {
      const timestamp = new Date().toLocaleTimeString();
      setConsoleLogs(prev => {
        const next = [
          ...prev,
          `[${timestamp}] DIAGNOSTIC: CPU @ ${sys.cpu_percent}%, Memory @ ${sys.memory_percent}% (${sys.memory_used_mb}MB)`,
          `[${timestamp}] PING: PostgreSQL check response in ${sys.db_latency_ms}ms`,
          `[${timestamp}] PING: Redis check response in ${sys.redis_latency_ms}ms`
        ];
        if (next.length > 50) next.shift(); // keep last 50
        return next;
      });
    }
  }, [sys.cpu_percent]);

  const handleGenerateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyName || !ownerEmail) return;

    try {
      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: keyName, owner_email: ownerEmail }),
      });
      if (res.ok) {
        const data = await res.json();
        setGeneratedKey(data.key);
        setKeyName('');
        setOwnerEmail('');
        fetchKeys();
      }
    } catch (e) {
      console.error('Failed to create key:', e);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatUptime = (seconds: number) => {
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    
    let parts = [];
    if (d > 0) parts.push(`${d}d`);
    if (h > 0) parts.push(`${h}h`);
    if (m > 0) parts.push(`${m}m`);
    parts.push(`${s}s`);
    return parts.join(' ');
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Infrastructure Core Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* CPU Monitor */}
        <div className="glass-panel p-6 rounded-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-zinc-400">
              <Cpu className="h-5 w-5 text-blue-500" />
              <span className="text-sm font-semibold">FastAPI CPU Load</span>
            </div>
            <span className="text-xs font-mono font-bold text-zinc-300">{sys.cpu_percent}%</span>
          </div>
          <div className="w-full bg-zinc-900 rounded-full h-2">
            <div 
              className="bg-blue-500 h-2 rounded-full transition-all duration-500 glow-primary" 
              style={{ width: `${sys.cpu_percent}%` }}
            ></div>
          </div>
          <span className="text-[10px] text-zinc-500 font-mono block">Virtual CPU core allocation</span>
        </div>

        {/* Memory Monitor */}
        <div className="glass-panel p-6 rounded-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-zinc-400">
              <Activity className="h-5 w-5 text-violet-500" />
              <span className="text-sm font-semibold">Memory Utilization</span>
            </div>
            <span className="text-xs font-mono font-bold text-zinc-300">{sys.memory_percent}%</span>
          </div>
          <div className="w-full bg-zinc-900 rounded-full h-2">
            <div 
              className="bg-violet-500 h-2 rounded-full transition-all duration-500 glow-accent" 
              style={{ width: `${sys.memory_percent}%` }}
            ></div>
          </div>
          <span className="text-[10px] text-zinc-500 font-mono block">Used: {sys.memory_used_mb} MB</span>
        </div>

        {/* Uptime Monitor */}
        <div className="glass-panel p-6 rounded-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-zinc-400">
              <Clock className="h-5 w-5 text-emerald-500" />
              <span className="text-sm font-semibold">Container Uptime</span>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-400">online</span>
          </div>
          <div className="text-2xl font-mono font-bold text-zinc-200">
            {formatUptime(sys.uptime_seconds)}
          </div>
          <span className="text-[10px] text-zinc-500 font-mono block">FastAPI daemon process lifetime</span>
        </div>

      </div>

      {/* API Key generation and active keys list */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Token Generator */}
        <div className="glass-panel p-6 rounded-xl space-y-5">
          <div>
            <h4 className="text-base font-semibold">Developer API Key Provisioning</h4>
            <p className="text-xs text-zinc-500">Provision unique secure headers to test custom rate limit triggers</p>
          </div>

          <form onSubmit={handleGenerateKey} className="space-y-3">
            <div>
              <label className="text-[10px] font-mono text-zinc-500 block mb-1">Key Description Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Local Staging Tester"
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                className="w-full bg-zinc-900/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-blue-500 font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] font-mono text-zinc-500 block mb-1">Owner Email</label>
              <input
                type="email"
                required
                placeholder="developer@velocityshield.io"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                className="w-full bg-zinc-900/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-blue-500 font-mono"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
            >
              <Key className="h-4 w-4" />
              <span>Provision Key</span>
            </button>
          </form>

          {generatedKey && (
            <div className="bg-blue-500/5 border border-blue-500/20 rounded-lg p-3 space-y-2 animate-fadeIn">
              <span className="text-[10px] text-blue-400 font-mono font-medium block">Generated API Key:</span>
              <div className="flex items-center justify-between bg-zinc-950 p-2 rounded border border-zinc-800">
                <span className="font-mono text-xs text-emerald-400 select-all">{generatedKey}</span>
                <button
                  onClick={() => copyToClipboard(generatedKey)}
                  className="p-1 hover:bg-zinc-900 rounded text-zinc-400 hover:text-zinc-100 cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
              <p className="text-[9px] text-zinc-500">
                Attach this key to requests as headers `X-API-Key: {generatedKey}`.
              </p>
            </div>
          )}
        </div>

        {/* Generated Keys registry */}
        <div className="glass-panel p-6 rounded-xl space-y-4">
          <div>
            <h4 className="text-base font-semibold">Active Credentials Directory</h4>
            <p className="text-xs text-zinc-500">Provisioned credentials authorized to query VelocityShield</p>
          </div>

          <div className="overflow-y-auto max-h-56 divide-y divide-zinc-800/60 pr-2">
            {keysList.map((k) => (
              <div key={k.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-medium text-zinc-300 block">{k.name}</span>
                  <span className="text-[10px] text-zinc-500 font-mono block">{k.owner_email}</span>
                </div>
                <div className="text-right">
                  <span className="font-mono text-[10px] text-blue-400 block">{k.key.substring(0, 10)}...</span>
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 glow-success mt-1"></span>
                </div>
              </div>
            ))}
            {keysList.length === 0 && (
              <div className="py-12 text-center text-zinc-500 italic">No API keys provisioned.</div>
            )}
          </div>
        </div>

        {/* Live diagnostics console log */}
        <div className="glass-panel p-6 rounded-xl space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2 text-zinc-400">
              <Terminal className="h-4.5 w-4.5 text-blue-500" />
              <h4 className="text-base font-semibold">Telemetry Diagnostics Console</h4>
            </div>
            <p className="text-xs text-zinc-500">Direct stdout debug reports from caching daemon</p>
          </div>

          <div className="bg-zinc-950/70 border border-zinc-850 p-3 rounded-lg font-mono text-[10px] text-zinc-400 h-44 overflow-y-auto space-y-1 scrollbar-thin">
            {consoleLogs.map((log, i) => (
              <div key={i} className="leading-normal">
                <span className="text-zinc-600">&gt;</span> {log}
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
};
