import React from 'react';
import { 
  Shield, 
  Activity, 
  Search, 
  Database, 
  Gauge, 
  Cpu, 
  BarChart3, 
  Sun, 
  Moon, 
  Radio, 
  Wifi, 
  WifiOff 
} from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isDarkMode: boolean;
  toggleTheme: () => void;
  wsState: 'connecting' | 'connected' | 'reconnecting' | 'polling';
  systemStatus: any;
}

export const Layout: React.FC<LayoutProps> = ({
  children,
  activeTab,
  setActiveTab,
  isDarkMode,
  toggleTheme,
  wsState,
  systemStatus
}) => {
  const menuItems = [
    { id: 'overview', name: 'Overview', icon: Activity },
    { id: 'explorer', name: 'Request Explorer', icon: Search },
    { id: 'cache', name: 'Cache Management', icon: Database },
    { id: 'ratelimit', name: 'Rate Limiting', icon: Gauge },
    { id: 'performance', name: 'Performance Analytics', icon: BarChart3 },
    { id: 'infra', name: 'Infrastructure Health', icon: Cpu },
  ];

  const getWsStateDetails = () => {
    switch (wsState) {
      case 'connected':
        return { text: 'Live WS Connected', color: 'bg-emerald-500 text-emerald-400 border-emerald-500/20' };
      case 'reconnecting':
        return { text: 'WS Reconnecting...', color: 'bg-amber-500 text-amber-400 border-amber-500/20' };
      case 'polling':
        return { text: 'HTTP Polling', color: 'bg-blue-500 text-blue-400 border-blue-500/20' };
      case 'connecting':
      default:
        return { text: 'Connecting...', color: 'bg-zinc-500 text-zinc-400 border-zinc-500/20' };
    }
  };

  const wsDetails = getWsStateDetails();

  return (
    <div className={`min-h-screen flex ${isDarkMode ? 'dark bg-zinc-950 text-zinc-100' : 'bg-zinc-50 text-zinc-900'}`}>
      
      {/* Sidebar */}
      <aside className={`w-64 border-r ${isDarkMode ? 'border-zinc-800 bg-zinc-900/40' : 'border-zinc-200 bg-white/70'} backdrop-blur-md flex flex-col z-20`}>
        <div className="p-6 border-b border-inherit flex items-center space-x-3">
          <Shield className="h-8 w-8 text-blue-500 fill-blue-500/10" />
          <div>
            <h1 className="text-xl font-bold tracking-wider bg-gradient-to-r from-blue-400 to-indigo-500 bg-clip-text text-transparent">
              VelocityShield
            </h1>
            <p className="text-xs text-zinc-500 font-medium">Performance Engine</p>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-150 ${
                  isActive 
                    ? isDarkMode 
                      ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20 glow-card-blue' 
                      : 'bg-blue-50/70 text-blue-600 border border-blue-100'
                    : isDarkMode 
                      ? 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200 border border-transparent' 
                      : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 border border-transparent'
                }`}
              >
                <Icon className={`h-5 w-5 ${isActive ? 'text-blue-500' : 'text-zinc-500'}`} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-inherit flex items-center justify-between text-xs text-zinc-500">
          <span>v1.0.0 (Stable)</span>
          <a 
            href="/api/export/csv"
            className="hover:text-blue-500 transition-colors font-medium cursor-pointer"
          >
            Export Logs
          </a>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Header */}
        <header className={`h-16 border-b ${isDarkMode ? 'border-zinc-800 bg-zinc-900/20' : 'border-zinc-200 bg-white/40'} backdrop-blur-md flex items-center justify-between px-8 z-10`}>
          <div className="flex items-center space-x-4">
            <span className="text-sm font-semibold tracking-wide capitalize">
              {activeTab.replace('_', ' ')}
            </span>
            
            <div className={`flex items-center space-x-1.5 px-2 py-0.5 rounded-full border text-[10px] font-semibold bg-opacity-10 ${wsDetails.color}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${wsDetails.text.includes('Connected') ? 'bg-emerald-500 animate-pulse' : wsState === 'reconnecting' ? 'bg-amber-500 animate-pulse' : wsState === 'connecting' ? 'bg-zinc-400 animate-pulse' : 'bg-blue-500'}`}></span>
              <span>{wsDetails.text}</span>
            </div>
          </div>

          <div className="flex items-center space-x-6">
            {/* System Ping Telemetry */}
            {systemStatus && (
              <div className="hidden md:flex items-center space-x-4 text-xs font-mono">
                {/* FastAPI Status */}
                <div className="flex items-center space-x-1">
                  <span className="text-zinc-500">API:</span>
                  <span className={`px-1.5 py-0.5 rounded ${systemStatus.db_status === 'healthy' ? 'text-emerald-400 bg-emerald-500/10' : 'text-red-400 bg-red-500/10'}`}>
                    online
                  </span>
                </div>
                {/* Postgres Latency */}
                <div className="flex items-center space-x-1">
                  <span className="text-zinc-500">PostgreSQL:</span>
                  <span className={`px-1.5 py-0.5 rounded font-medium ${
                    systemStatus.db_latency_ms < 10 && systemStatus.db_latency_ms >= 0
                      ? 'text-emerald-400 bg-emerald-500/10'
                      : systemStatus.db_latency_ms >= 10 
                        ? 'text-amber-400 bg-amber-500/10'
                        : 'text-red-400 bg-red-500/10'
                  }`}>
                    {systemStatus.db_latency_ms >= 0 ? `${systemStatus.db_latency_ms}ms` : 'offline'}
                  </span>
                </div>
                {/* Redis Latency */}
                <div className="flex items-center space-x-1">
                  <span className="text-zinc-500">Redis:</span>
                  <span className={`px-1.5 py-0.5 rounded font-medium ${
                    systemStatus.redis_latency_ms < 5 && systemStatus.redis_latency_ms >= 0
                      ? 'text-emerald-400 bg-emerald-500/10'
                      : systemStatus.redis_latency_ms >= 5
                        ? 'text-amber-400 bg-amber-500/10'
                        : 'text-red-400 bg-red-500/10'
                  }`}>
                    {systemStatus.redis_latency_ms >= 0 ? `${systemStatus.redis_latency_ms}ms` : 'offline'}
                  </span>
                </div>
              </div>
            )}

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className={`p-2 rounded-lg border transition-all ${
                isDarkMode 
                  ? 'border-zinc-800 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200' 
                  : 'border-zinc-200 hover:bg-zinc-100 text-zinc-600 hover:text-zinc-950'
              }`}
            >
              {isDarkMode ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
            </button>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 overflow-y-auto p-8">
          {children}
        </main>
      </div>
    </div>
  );
};
