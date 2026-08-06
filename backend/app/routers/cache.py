from fastapi import APIRouter, HTTPException, Query
from app.utils.helpers import redis_client
from app.middleware.cache import no_cache
from typing import List, Dict, Any
import json
import base64

router = APIRouter(prefix="/cache")

@router.get("/stats")
@no_cache()
def get_cache_stats():
    # Cache hit ratio
    total_reqs = float(redis_client.get("metrics:total_requests") or 0)
    hits = float(redis_client.get("metrics:cache_hits") or 0)
    misses = float(redis_client.get("metrics:cache_misses") or 0)
    
    hit_ratio = round((hits / total_reqs) * 100, 2) if total_reqs > 0 else 0.0

    # Redis info
    try:
        info = redis_client.info()
        used_memory = info.get("used_memory", 0)
        used_memory_human = info.get("used_memory_human", "0B")
    except Exception:
        used_memory = 0
        used_memory_human = "unknown"

    # Scan for keys to count
    keys_count = 0
    for _ in redis_client.scan_iter("cache:GET:*"):
        keys_count += 1

    return {
        "hit_ratio": hit_ratio,
        "hits": int(hits),
        "misses": int(misses),
        "total_keys": keys_count,
        "used_memory_bytes": used_memory,
        "used_memory_human": used_memory_human
    }

@router.get("/keys", response_model=List[Dict[str, Any]])
@no_cache()
def list_cache_keys():
    keys_list = []
    
    # Safely scan for keys matching cache prefix
    for key in redis_client.scan_iter("cache:GET:*"):
        ttl = redis_client.ttl(key)
        size_bytes = redis_client.strlen(key) or 0
        
        # Parse cache key layout cache:GET:path:query_params:api_key
        parts = key.split(":")
        method = parts[1] if len(parts) > 1 else "GET"
        endpoint = parts[2] if len(parts) > 2 else "unknown"
        query_params = parts[3] if len(parts) > 3 else ""
        api_key = parts[4] if len(parts) > 4 else "none"

        keys_list.append({
            "key": key,
            "method": method,
            "endpoint": endpoint,
            "query_params": query_params,
            "api_key": api_key,
            "ttl": ttl,
            "size_bytes": size_bytes
        })
    
    # Sort by TTL desc
    keys_list.sort(key=lambda x: x["ttl"], reverse=True)
    return keys_list

@router.get("/view")
@no_cache()
def view_cache_payload(key: str = Query(..., description="Redis cache key to view")):
    payload = redis_client.get(key)
    if not payload:
        raise HTTPException(status_code=404, detail="Cache key not found or expired")
    
    try:
        data = json.loads(payload)
        # Decode content for display
        raw_content = base64.b64decode(data["content"]).decode("utf-8", errors="ignore")
        try:
            # If JSON, parse it for pretty rendering
            parsed_content = json.loads(raw_content)
        except Exception:
            parsed_content = raw_content

        return {
            "key": key,
            "status_code": data["status_code"],
            "content_type": data["headers"].get("content-type", "application/json"),
            "headers": data["headers"],
            "payload": parsed_content
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read cache payload: {str(e)}")

@router.delete("/key")
@no_cache()
def delete_cache_key(key: str = Query(..., description="Redis cache key to delete")):
    deleted = redis_client.delete(key)
    if not deleted:
        raise HTTPException(status_code=404, detail="Cache key not found")
    # Also remove from custom registry set if it exists
    redis_client.srem("cache:keys_registry", key)
    return {"status": "success", "message": f"Cache key '{key}' deleted"}

@router.post("/flush")
@no_cache()
def flush_all_cache():
    # Gather keys using scan_iter to prevent thread blocks
    keys_to_delete = []
    for key in redis_client.scan_iter("cache:GET:*"):
        keys_to_delete.append(key)
    
    if keys_to_delete:
        redis_client.delete(*keys_to_delete)
        
    redis_client.delete("cache:keys_registry")
    
    # Reset cache hits/misses to show immediate impact
    # Wait, the user might want metrics kept, let's keep total_requests but reset cache counters if they want,
    # or just log a message. Keeping them is usually safer, but clearing shows instant feedback.
    # Let's keep them and return count of deleted keys.
    return {
        "status": "success",
        "message": f"Cache flushed successfully. Removed {len(keys_to_delete)} keys."
    }
