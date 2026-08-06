from fastapi import APIRouter, HTTPException, Query, Body
from app.utils.helpers import redis_client
from app.middleware.cache import no_cache
from typing import List, Dict, Any
import json

router = APIRouter(prefix="/rate-limit")

@router.get("/stats")
@no_cache()
def get_rate_limit_stats():
    # 1. Total violations
    violations_total = int(redis_client.get("rate_limit:violations:total") or 0)
    
    # 2. Top offenders (from ZSET rate_limit:offenders)
    offenders = []
    raw_offenders = redis_client.zrevrange("rate_limit:offenders", 0, 9, withscores=True)
    for identifier, score in raw_offenders:
        offenders.append({
            "identifier": identifier,
            "violations_count": int(score)
        })

    # 3. Active rate limit keys (live counters)
    active_counters = []
    # Scan for keys of format rate_limit:{ip_or_key}:{path}
    for key in redis_client.scan_iter("rate_limit:*"):
        # Skip special configurations
        if (
            key == "rate_limit:whitelist" or 
            key == "rate_limit:offenders" or 
            key == "rate_limit:violations:total" or 
            key == "rate_limit:violations:log"
        ):
            continue

        # Extract details
        parts = key.split(":")
        if len(parts) >= 3:
            identifier = parts[1]
            path = ":".join(parts[2:]) # handle path which could have colons (unlikely but safe)
            
            req_count = redis_client.zcard(key) or 0
            ttl = redis_client.ttl(key)
            
            active_counters.append({
                "key": key,
                "identifier": identifier,
                "path": path,
                "request_count": req_count,
                "ttl": ttl
            })

    # Sort active counters by request count descending
    active_counters.sort(key=lambda x: x["request_count"], reverse=True)

    # 4. Recent violations logs
    violations_log = []
    raw_logs = redis_client.lrange("rate_limit:violations:log", 0, 49)
    for log_str in raw_logs:
        try:
            violations_log.append(json.loads(log_str))
        except Exception:
            pass

    return {
        "total_violations": violations_total,
        "top_offenders": offenders,
        "active_counters": active_counters[:50], # return top 50 active counters
        "recent_violations": violations_log
    }

# Whitelist endpoints
@router.post("/whitelist")
@no_cache()
def add_to_whitelist(ip: str = Body(..., embed=True)):
    if not ip:
        raise HTTPException(status_code=400, detail="IP address required")
    redis_client.sadd("rate_limit:whitelist", ip)
    # Clear any active rate limits for this IP
    for key in redis_client.scan_iter(f"rate_limit:{ip}:*"):
        redis_client.delete(key)
    return {"status": "success", "message": f"IP {ip} added to whitelist"}

@router.delete("/whitelist")
@no_cache()
def remove_from_whitelist(ip: str = Query(..., description="IP to remove from whitelist")):
    removed = redis_client.srem("rate_limit:whitelist", ip)
    if not removed:
        raise HTTPException(status_code=404, detail="IP not found in whitelist")
    return {"status": "success", "message": f"IP {ip} removed from whitelist"}

@router.get("/whitelist", response_model=List[str])
@no_cache()
def list_whitelist():
    return list(redis_client.smembers("rate_limit:whitelist"))

# Reset rate limit metrics
@router.post("/reset-metrics")
@no_cache()
def reset_rate_limit_metrics():
    redis_client.set("rate_limit:violations:total", "0")
    redis_client.delete("rate_limit:offenders")
    redis_client.delete("rate_limit:violations:log")
    return {"status": "success", "message": "Rate limit statistics reset successfully"}
