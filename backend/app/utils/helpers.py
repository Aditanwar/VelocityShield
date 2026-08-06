import redis
import psutil
import time
from app.config import settings

# Shared Redis Client (decode_responses=True simplifies working with strings/JSON)
redis_client = redis.Redis.from_url(settings.REDIS_URL, decode_responses=True)

# Start time for uptime calculation
START_TIME = time.time()

def get_system_metrics():
    """
    Returns live system metrics using psutil
    """
    try:
        cpu = psutil.cpu_percent(interval=None)
        mem = psutil.virtual_memory()
        
        # Calculate uptime
        uptime = time.time() - START_TIME
        
        return {
            "cpu_percent": cpu,
            "memory_percent": mem.percent,
            "memory_used_mb": round(mem.used / (1024 * 1024), 2),
            "memory_total_mb": round(mem.total / (1024 * 1024), 2),
            "uptime_seconds": round(uptime, 2)
        }
    except Exception as e:
        print(f"Error reading system metrics: {e}")
        return {
            "cpu_percent": 0.0,
            "memory_percent": 0.0,
            "memory_used_mb": 0.0,
            "memory_total_mb": 0.0,
            "uptime_seconds": 0.0
        }
