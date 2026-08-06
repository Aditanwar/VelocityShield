import time
import json
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response
from app.database import SessionLocal
from app.models import RequestLog
from app.utils.helpers import redis_client

class LoggingMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        # Determine if we should log this request
        path = request.url.path
        # Skip logger for WebSockets, metrics, health, docs to avoid noise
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

        start_time = time.time()
        
        # Capture API key if provided
        api_key = request.headers.get("x-api-key") or request.query_params.get("api_key")
        
        # Capture client IP
        client_ip = request.headers.get("x-forwarded-for") or (request.client.host if request.client else "unknown")
        # In docker, proxy might add multiple IPs, take first
        if "," in client_ip:
            client_ip = client_ip.split(",")[0].strip()

        # Capture request payload for POST/PUT requests
        request_payload = None
        if request.method in ["POST", "PUT", "PATCH"]:
            try:
                body = await request.body()
                request_payload = body.decode("utf-8", errors="ignore")[:1000] # Limit to 1KB
                # Reset request receive so downstream endpoint can read it
                async def receive():
                    return {"type": "http.request", "body": body}
                request._receive = receive
            except Exception:
                request_payload = "[Unreadable Payload]"

        # Initialize request state variables
        request.state.cache_hit = False
        request.state.api_key = api_key
        request.state.client_ip = client_ip

        # Execute endpoint
        try:
            response = await call_next(request)
        except Exception as e:
            # Create a 500 error response to log it
            response = Response(
                content=json.dumps({"error": f"Internal Server Error: {str(e)}"}),
                status_code=500,
                media_type="application/json"
            )

        duration_ms = round((time.time() - start_time) * 1000.0, 2)
        
        # Read cache status set by cache middleware
        cache_hit = getattr(request.state, "cache_hit", False)

        # Retrieve response body for logging (if text/json and small)
        response_payload = None
        content_type = response.headers.get("content-type", "")
        if "application/json" in content_type or "text/" in content_type:
            try:
                # Accumulate response chunks
                response_body = b""
                async for chunk in response.body_iterator:
                    response_body += chunk
                
                # Re-assign body_iterator so the client gets the data
                async def new_body_iterator():
                    yield response_body
                response.body_iterator = new_body_iterator()
                
                response_payload = response_body.decode("utf-8", errors="ignore")[:1000] # Limit to 1KB
            except Exception:
                response_payload = "[Unreadable Response]"

        # Save to database
        db = SessionLocal()
        try:
            log_entry = RequestLog(
                method=request.method,
                path=path,
                query_params=str(request.query_params) if request.query_params else None,
                status_code=response.status_code,
                response_time_ms=duration_ms,
                cache_hit=cache_hit,
                client_ip=client_ip,
                api_key_used=api_key,
                request_payload=request_payload,
                response_payload=response_payload
            )
            db.add(log_entry)
            db.commit()
            
            # Increment request counter in Redis for metrics dashboard
            redis_client.incr("metrics:total_requests")
            if cache_hit:
                redis_client.incr("metrics:cache_hits")
            else:
                redis_client.incr("metrics:cache_misses")
                
            if response.status_code == 429:
                redis_client.incr("metrics:rate_limited_requests")
                
            # Log average latency to Redis using moving average
            # (let's keep the last 100 latency measurements in a Redis list to calculate running average)
            redis_client.lpush("metrics:latencies", duration_ms)
            redis_client.ltrim("metrics:latencies", 0, 99)

        except Exception as e:
            print(f"Error logging request: {e}")
        finally:
            db.close()

        # Add custom headers indicating VelocityShield processing info
        response.headers["X-VelocityShield-Latency-MS"] = str(duration_ms)
        response.headers["X-Cache"] = "HIT" if cache_hit else "MISS"

        return response
