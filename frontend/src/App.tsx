import React, { useState, useEffect } from 'react';
import { Layout } from './components/Layout';
import { Overview } from './components/Overview';
import { RequestExplorer } from './components/RequestExplorer';
import { CacheManagement } from './components/CacheManagement';
import { RateLimiting } from './components/RateLimiting';
import { PerformanceAnalytics } from './components/PerformanceAnalytics';
import { Infrastructure } from './components/Infrastructure';

function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [wsState, setWsState] = useState<'connecting' | 'connected' | 'reconnecting' | 'polling'>('connecting');
  const [metricsData, setMetricsData] = useState<any>(null);

  // Manage Dark/Light theme class
  useEffect(() => {
    const root = window.document.documentElement;
    if (isDarkMode) {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.add('light');
      root.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Combined WebSockets logic with resilient REST polling fallback
  useEffect(() => {
    let ws: WebSocket | null = null;
    let pollInterval: any = null;
    let reconnectAttempts = 0;
    const maxReconnectAttempts = 2;

    const getWsUrl = () => {
      const apiEnv = import.meta.env.VITE_API_URL;
      if (apiEnv) {
        return apiEnv.replace(/^http/, 'ws') + '/ws/metrics';
      }
      // Fallback to local uvicorn host
      return `ws://${window.location.hostname}:8001/ws/metrics`;
    };

    const fetchRestFallback = async () => {
      try {
        const metricsRes = await fetch('/metrics');
        const healthRes = await fetch('/health');
        
        if (metricsRes.ok && healthRes.ok) {
          const metrics = await metricsRes.json();
          const health = await healthRes.json();
          
          setMetricsData({
            overview: metrics.overview,
            recent_logs: metrics.recent_logs,
            system: {
              cpu_percent: health.system.cpu_percent,
              memory_percent: health.system.memory_percent,
              memory_used_mb: health.system.memory_used_mb,
              uptime_seconds: health.system.uptime_seconds,
              db_latency_ms: health.postgres.latency_ms,
              db_status: health.postgres.status,
              redis_latency_ms: health.redis.latency_ms,
              redis_status: health.redis.status
            }
          });
        }
      } catch (e) {
        console.error('REST fallback polling failed:', e);
      }
    };

    const startPolling = () => {
      setWsState('polling');
      fetchRestFallback();
      pollInterval = setInterval(fetchRestFallback, 4000);
    };

    const connectWebSocket = () => {
      const wsUrl = getWsUrl();
      console.log(`Connecting WebSocket: ${wsUrl}`);
      
      try {
        ws = new WebSocket(wsUrl);

        ws.onopen = () => {
          console.log('WebSocket connection successful');
          setWsState('connected');
          reconnectAttempts = 0;
          if (pollInterval) {
            clearInterval(pollInterval);
            pollInterval = null;
          }
        };

        ws.onmessage = (event) => {
          try {
            const parsed = JSON.parse(event.data);
            setMetricsData(parsed);
          } catch (e) {
            console.error('WebSocket parse error:', e);
          }
        };

        ws.onclose = (e) => {
          console.log('WebSocket closed:', e.reason);
          ws = null;
          handleReconnect();
        };

        ws.onerror = (err) => {
          console.error('WebSocket encountered error:', err);
          if (ws) ws.close();
        };
      } catch (e) {
        console.error('WebSocket initialization failed:', e);
        handleReconnect();
      }
    };

    const handleReconnect = () => {
      if (reconnectAttempts < maxReconnectAttempts) {
        reconnectAttempts++;
        setWsState('reconnecting');
        console.log(`Retrying connection... Attempt ${reconnectAttempts}/${maxReconnectAttempts}`);
        setTimeout(connectWebSocket, 3000);
      } else {
        console.log('Max reconnect attempts reached. Switching to REST polling fallback...');
        startPolling();
      }
    };

    // Initialize Websocket connection
    connectWebSocket();

    // Cleanup hook
    return () => {
      if (ws) {
        ws.close();
      }
      if (pollInterval) {
        clearInterval(pollInterval);
      }
    };
  }, []);

  const toggleTheme = () => {
    setIsDarkMode(!isDarkMode);
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return <Overview data={metricsData} />;
      case 'explorer':
        return <RequestExplorer />;
      case 'cache':
        return <CacheManagement />;
      case 'ratelimit':
        return <RateLimiting />;
      case 'performance':
        return <PerformanceAnalytics />;
      case 'infra':
        return <Infrastructure systemData={metricsData} />;
      default:
        return <Overview data={metricsData} />;
    }
  };

  return (
    <Layout
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      isDarkMode={isDarkMode}
      toggleTheme={toggleTheme}
      wsState={wsState}
      systemStatus={metricsData?.system}
    >
      {renderTabContent()}
    </Layout>
  );
}

export default App;
