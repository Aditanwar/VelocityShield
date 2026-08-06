import time
import json
import asyncio
from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
from sqlalchemy import text
from app import database, models, schemas
from app.utils.helpers import redis_client, get_system_metrics
from app.middleware.cache import no_cache
from typing import List

router = APIRouter()

# Simple connection manager for WebSockets
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: str):
        for connection in self.active_connections:
            try:
                await connection.send_text(message)
            except Exception:
                # remove dead connections
                pass

manager = ConnectionManager()

@router.get("/health")
@no_cache()
def get_health(db: Session = Depends(database.get_db)):
    # 1. FastAPI status
    fastapi_status = "healthy"
    
    # 2. Database latency check
    db_start = time.time()
    try:
        db.execute(text("SELECT 1")).fetchone()
        db_latency_ms = round((time.time() - db_start) * 1000, 2)
        postgres_status = "healthy"
    except Exception as e:
        db_latency_ms = -1.0
        postgres_status = f"unhealthy: {str(e)}"
        fastapi_status = "degraded"

    # 3. Redis latency check
    redis_start = time.time()
    try:
        redis_client.ping()
        redis_latency_ms = round((time.time() - redis_start) * 1000, 2)
        redis_status = "healthy"
    except Exception as e:
        redis_latency_ms = -1.0
        redis_status = f"unhealthy: {str(e)}"
        fastapi_status = "degraded"

    # System specs
    sys_specs = get_system_metrics()

    return {
        "status": fastapi_status,
        "postgres": {
            "status": postgres_status,
            "latency_ms": db_latency_ms
        },
        "redis": {
            "status": redis_status,
            "latency_ms": redis_latency_ms
        },
        "system": sys_specs
    }

@router.get("/metrics")
@no_cache()
def get_combined_metrics(db: Session = Depends(database.get_db)):
    # Total requests & cache metrics from Redis
    total_requests = int(redis_client.get("metrics:total_requests") or 0)
    cache_hits = int(redis_client.get("metrics:cache_hits") or 0)
    cache_misses = int(redis_client.get("metrics:cache_misses") or 0)
    rate_limited = int(redis_client.get("metrics:rate_limited_requests") or 0)
    
    cache_ratio = round((cache_hits / total_requests) * 100, 2) if total_requests > 0 else 0.0

    # Calculate average latency from Redis
    latencies = redis_client.lrange("metrics:latencies", 0, -1)
    avg_latency = 0.0
    if latencies:
        avg_latency = round(sum(float(lat) for lat in latencies) / len(latencies), 2)

    # Active rate limit keys
    active_rl_keys = 0
    for _ in redis_client.scan_iter("rate_limit:*"):
        active_rl_keys += 1
    # subtract configurations
    active_rl_keys = max(0, active_rl_keys - 4)

    # Redis memory usage
    redis_memory = 0
    try:
        info = redis_client.info()
        redis_memory = info.get("used_memory", 0)
    except Exception:
        pass

    # Fetch last 15 request logs from Postgres
    recent_logs = db.query(models.RequestLog).order_by(models.RequestLog.timestamp.desc()).limit(15).all()
    recent_logs_serialized = [
        {
            "id": log.id,
            "timestamp": log.timestamp.isoformat(),
            "method": log.method,
            "path": log.path,
            "status_code": log.status_code,
            "response_time_ms": log.response_time_ms,
            "cache_hit": log.cache_hit,
            "client_ip": log.client_ip
        }
        for log in recent_logs
    ]

    return {
        "overview": {
            "total_requests": total_requests,
            "cache_hits": cache_hits,
            "cache_misses": cache_misses,
            "cache_ratio": cache_ratio,
            "rate_limited_requests": rate_limited,
            "average_latency_ms": avg_latency,
            "active_rate_limit_keys": active_rl_keys,
            "redis_memory_usage_bytes": redis_memory
        },
        "recent_logs": recent_logs_serialized
    }

@router.websocket("/ws/metrics")
async def websocket_metrics(websocket: WebSocket):
    await manager.connect(websocket)
    
    # Track previous request count to compute requests/sec
    prev_req_count = int(redis_client.get("metrics:total_requests") or 0)
    prev_time = time.time()
    
    try:
        while True:
            # Gather metrics
            db = database.SessionLocal()
            try:
                # 1. Active metrics
                total_requests = int(redis_client.get("metrics:total_requests") or 0)
                cache_hits = int(redis_client.get("metrics:cache_hits") or 0)
                cache_misses = int(redis_client.get("metrics:cache_misses") or 0)
                rate_limited = int(redis_client.get("metrics:rate_limited_requests") or 0)
                
                cache_ratio = round((cache_hits / total_requests) * 100, 2) if total_requests > 0 else 0.0

                # Latencies list
                latencies = redis_client.lrange("metrics:latencies", 0, -1)
                avg_latency = 0.0
                if latencies:
                    avg_latency = round(sum(float(lat) for lat in latencies) / len(latencies), 2)

                # Compute requests/sec (throughput)
                now = time.time()
                time_delta = now - prev_time
                req_delta = total_requests - prev_req_count
                
                req_per_sec = round(req_delta / time_delta, 1) if time_delta > 0 else 0.0
                
                # Reset previous state variables
                prev_req_count = total_requests
                prev_time = now

                # 2. Redis and Database latency measurements
                db_start = time.time()
                try:
                    db.execute(text("SELECT 1")).fetchone()
                    db_latency = round((time.time() - db_start) * 1000, 2)
                    db_status = "healthy"
                except Exception:
                    db_latency = -1.0
                    db_status = "unhealthy"

                redis_start = time.time()
                try:
                    redis_client.ping()
                    redis_latency = round((time.time() - redis_start) * 1000, 2)
                    redis_status = "healthy"
                except Exception:
                    redis_latency = -1.0
                    redis_status = "unhealthy"

                # Redis memory usage
                redis_mem = 0
                try:
                    redis_mem = int(redis_client.info().get("used_memory", 0))
                except Exception:
                    pass

                # System specs
                sys_specs = get_system_metrics()

                # Recent logs (last 10 items)
                recent_logs = db.query(models.RequestLog).order_by(models.RequestLog.timestamp.desc()).limit(10).all()
                recent_logs_serialized = [
                    {
                        "id": log.id,
                        "timestamp": log.timestamp.isoformat(),
                        "method": log.method,
                        "path": log.path,
                        "status_code": log.status_code,
                        "response_time_ms": log.response_time_ms,
                        "cache_hit": log.cache_hit,
                        "client_ip": log.client_ip
                    }
                    for log in recent_logs
                ]

                # Compose payload
                payload = {
                    "overview": {
                        "total_requests": total_requests,
                        "cache_hits": cache_hits,
                        "cache_misses": cache_misses,
                        "cache_ratio": cache_ratio,
                        "rate_limited_requests": rate_limited,
                        "average_latency_ms": avg_latency,
                        "redis_memory_usage_bytes": redis_mem,
                        "requests_per_sec": req_per_sec
                    },
                    "system": {
                        "cpu_percent": sys_specs["cpu_percent"],
                        "memory_percent": sys_specs["memory_percent"],
                        "memory_used_mb": sys_specs["memory_used_mb"],
                        "uptime_seconds": sys_specs["uptime_seconds"],
                        "db_latency_ms": db_latency,
                        "db_status": db_status,
                        "redis_latency_ms": redis_latency,
                        "redis_status": redis_status
                    },
                    "recent_logs": recent_logs_serialized
                }
                
                await websocket.send_text(json.dumps(payload))
            except Exception as e:
                print(f"Error compiling websocket metrics: {e}")
            finally:
                db.close()

            # Wait 1.5 seconds before next push
            await asyncio.sleep(1.5)
            
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        print(f"WebSocket execution error: {e}")
        manager.disconnect(websocket)
