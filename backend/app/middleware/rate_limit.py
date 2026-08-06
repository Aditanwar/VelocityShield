import time
import uuid
import json
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse
from app.utils.helpers import redis_client

def rate_limit(limit: int = 100, window: int = 60):
    """
    Decorator to apply custom rate limits to individual endpoints.
    Usage:
        @app.get("/products")
        @rate_limit(limit=10, window=60)
        def get_products(): ...
    """
    def decorator(func):
        func.rate_limit = (limit, window)
        return func
    return decorator

class RateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        # Skip rate limit checking for health, web sockets, metrics, etc.
        if (
            path.startswith("/ws") or 
            path == "/health" or 
            path == "/metrics" or 
            path.startswith("/docs") or 
            path.startswith("/openapi.json")
        ):
            return await call_next(request)

        # Get client identifier: API key takes precedence, fallback to client IP
        api_key = request.headers.get("x-api-key") or request.query_params.get("api_key")
        client_ip = request.headers.get("x-forwarded-for") or (request.client.host if request.client else "unknown")
        if "," in client_ip:
            client_ip = client_ip.split(",")[0].strip()

        identifier = api_key if api_key else client_ip

        # Check IP Whitelist
        if redis_client.sismember("rate_limit:whitelist", client_ip):
            return await call_next(request)

        # Retrieve route limits by matching request path against FastAPI app routes
        limit = 100
        window = 60
        
        from starlette.routing import Match
        for route in request.app.routes:
            match, _ = route.matches(request.scope)
            if match == Match.FULL:
                endpoint = getattr(route, "endpoint", None)
                if endpoint:
                    if hasattr(endpoint, "rate_limit"):
                        limit, window = endpoint.rate_limit
                    elif hasattr(endpoint, "__wrapped__") and hasattr(endpoint.__wrapped__, "rate_limit"):
                        limit, window = endpoint.__wrapped__.rate_limit
                break

        # Evaluate rate limiting via Redis Sorted Sets
        is_limited, retry_after = self._check_rate_limit(identifier, path, limit, window)

        if is_limited:
            # Record violation in Redis
            now = time.time()
            redis_client.incr("rate_limit:violations:total")
            redis_client.zincrby("rate_limit:offenders", 1, identifier)
            
            violation_log = {
                "ip": client_ip,
                "api_key": api_key,
                "path": path,
                "timestamp": datetime_string(now),
                "limit": limit,
                "window": window
            }
            redis_client.lpush("rate_limit:violations:log", json.dumps(violation_log))
            redis_client.ltrim("rate_limit:violations:log", 0, 99) # limit log history

            # Return 429 Rate Limit Exceeded response
            return JSONResponse(
                status_code=429,
                content={
                    "error": "Rate limit exceeded",
                    "retry_after": retry_after,
                    "limit": limit,
                    "window": window
                },
                headers={
                    "Retry-After": str(retry_after),
                    "X-RateLimit-Limit": str(limit),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": str(retry_after)
                }
            )

        # Add headers detailing rate-limits
        response = await call_next(request)
        
        # We can calculate the remaining quota in this window
        key = f"rate_limit:{identifier}:{path}"
        current_requests = redis_client.zcard(key) or 0
        remaining = max(0, limit - current_requests)
        
        response.headers["X-RateLimit-Limit"] = str(limit)
        response.headers["X-RateLimit-Remaining"] = str(remaining)
        
        return response

    def _check_rate_limit(self, identifier: str, path: str, limit: int, window: int) -> tuple[bool, int]:
        """
        Calculates rates using Redis Sorted Sets.
        Returns (is_limited, retry_after_seconds)
        """
        key = f"rate_limit:{identifier}:{path}"
        now = time.time()
        clear_before = now - window
        member_id = f"{now}-{uuid.uuid4()}"

        try:
            # Start Redis transaction
            pipe = redis_client.pipeline()
            # Remove timestamps outside the sliding window
            pipe.zremrangebyscore(key, "-inf", clear_before)
            # Fetch total count of requests within current window
            pipe.zcard(key)
            # Add current request timestamp
            pipe.zadd(key, {member_id: now})
            # Extend expiration so keys clean themselves up automatically
            pipe.expire(key, window)
            
            # Execute pipeline
            results = pipe.execute()
            count = results[1]

            if count > limit:
                # Retrieve the oldest score in the set to determine cooldown time
                oldest_elements = redis_client.zrange(key, 0, 0, withscores=True)
                if oldest_elements:
                    oldest_time = oldest_elements[0][1]
                    retry_after = max(1, int(window - (now - oldest_time)))
                else:
                    retry_after = window
                return True, retry_after

            return False, 0
        except Exception as e:
            # Fail-safe: allow requests if Redis goes offline, but log it
            print(f"Redis rate limiting error: {e}")
            return False, 0

def datetime_string(timestamp):
    return time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(timestamp))
