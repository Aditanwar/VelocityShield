import time
import json
import base64
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response
from app.utils.helpers import redis_client

def cached(ttl: int = 60):
    """
    Decorator to customize cache TTL on GET endpoints.
    Usage:
        @app.get("/products")
        @cached(ttl=300)
        def get_products(): ...
    """
    def decorator(func):
        func.cache_ttl = ttl
        return func
    return decorator

def no_cache():
    """
    Decorator to disable caching on specific GET endpoints.
    Usage:
        @app.get("/live-feed")
        @no_cache()
        def live_feed(): ...
    """
    def decorator(func):
        func.no_cache = True
        return func
    return decorator

class CacheMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        # We only cache GET requests
        if request.method != "GET":
            return await call_next(request)

        path = request.url.path
        # Exclude metrics, WebSockets, health, documents, and admin cache management
        if (
            path.startswith("/ws") or 
            path == "/health" or 
            path == "/metrics" or 
            path.startswith("/docs") or 
            path.startswith("/openapi.json") or
            path.startswith("/cache") or
            path.startswith("/rate-limit")
        ):
            return await call_next(request)

        # Inspect route config by matching path against FastAPI app routes
        ttl = 60  # default TTL
        should_cache = True

        from starlette.routing import Match
        for route in request.app.routes:
            match, _ = route.matches(request.scope)
            if match == Match.FULL:
                endpoint = getattr(route, "endpoint", None)
                if endpoint:
                    # Handle decorator flags
                    if hasattr(endpoint, "no_cache") or (hasattr(endpoint, "__wrapped__") and hasattr(endpoint.__wrapped__, "no_cache")):
                        should_cache = False
                    elif hasattr(endpoint, "cache_ttl"):
                        ttl = endpoint.cache_ttl
                    elif hasattr(endpoint, "__wrapped__") and hasattr(endpoint.__wrapped__, "cache_ttl"):
                        ttl = endpoint.__wrapped__.cache_ttl
                break

        if not should_cache:
            return await call_next(request)

        # Build cache key
        # Format: cache:GET:path:query_params:api_key
        api_key = request.headers.get("x-api-key") or request.query_params.get("api_key") or "none"
        query_str = str(request.query_params) if request.query_params else ""
        cache_key = f"cache:GET:{path}:{query_str}:{api_key}"

        # Try to retrieve from Redis
        try:
            cached_data = redis_client.get(cache_key)
            if cached_data:
                cached_json = json.loads(cached_data)
                
                # Reconstruct Response
                content = base64.b64decode(cached_json["content"])
                status_code = cached_json["status_code"]
                headers = cached_json["headers"]
                media_type = headers.get("content-type", "application/json")
                
                # Flag hit in request state
                request.state.cache_hit = True
                
                response = Response(
                    content=content,
                    status_code=status_code,
                    media_type=media_type
                )
                # Apply cached headers
                for k, v in headers.items():
                    if k.lower() not in ["content-length", "x-cache", "x-velocityshield-latency-ms"]:
                        response.headers[k] = v
                
                # Set hit header
                response.headers["X-Cache"] = "HIT"
                return response
        except Exception as e:
            print(f"Redis cache read error: {e}")

        # Execute endpoint on cache miss
        request.state.cache_hit = False
        response = await call_next(request)

        # Store response in cache if status code is successful (200 OK)
        if response.status_code == 200:
            try:
                # Retrieve response body (handles standard or chunked content stream)
                response_body = b""
                async for chunk in response.body_iterator:
                    response_body += chunk
                
                # Re-assign body iterator
                async def new_body_iterator():
                    yield response_body
                response.body_iterator = new_body_iterator()
                
                # Prepare headers dictionary
                headers_dict = dict(response.headers)
                
                # Serialize response details
                cached_payload = {
                    "content": base64.b64encode(response_body).decode("utf-8"),
                    "status_code": response.status_code,
                    "headers": headers_dict
                }
                
                # Save cache key to scan list (we maintain a set of keys for metrics search)
                redis_client.sadd("cache:keys_registry", cache_key)
                
                # Save payload to Redis with TTL
                redis_client.setex(
                    cache_key,
                    ttl,
                    json.dumps(cached_payload)
                )
            except Exception as e:
                print(f"Redis cache write error: {e}")

        return response
