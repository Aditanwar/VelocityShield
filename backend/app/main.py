from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import init_db, SessionLocal
from app.seed import seed_data
from app.config import settings
from app.routers import api, cache, rate_limit, metrics
from app.middleware.logging import LoggingMiddleware
from app.middleware.cache import CacheMiddleware
from app.middleware.rate_limit import RateLimitMiddleware
from app.utils.helpers import redis_client

app = FastAPI(
    title="VelocityShield API Performance Engineering Engine",
    description="Backend microservices platform demonstrating low-latency caching and sliding-window rate limiting.",
    version="1.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Adjust for production security if needed
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Custom Middlewares stacked in onion execution order
# Outer-most: LoggingMiddleware (intercepts and times everything)
# Middle: CacheMiddleware (intercepts GET cache hits before rate limit checking to optimize cost)
# Inner: RateLimitMiddleware (guards database actions from brute force)
app.add_middleware(LoggingMiddleware)
app.add_middleware(CacheMiddleware)
app.add_middleware(RateLimitMiddleware)

# Register routers
app.include_router(api.router)
app.include_router(cache.router)
app.include_router(rate_limit.router)
app.include_router(metrics.router)

@app.on_event("startup")
def startup_event():
    print("--------------------------------------------------")
    print("VelocityShield Engine starting up...")
    
    # 1. Initialize PostgreSQL tables
    print("Initializing Database...")
    init_db()
    
    # 2. Seed data
    db = SessionLocal()
    try:
        seed_data(db)
    finally:
        db.close()
        
    # 3. Test Redis connection
    try:
        redis_client.ping()
        print("Redis connection: HEALTHY")
        
        # Reset live metrics counters on cold start
        redis_client.set("metrics:total_requests", "0")
        redis_client.set("metrics:cache_hits", "0")
        redis_client.set("metrics:cache_misses", "0")
        redis_client.set("metrics:rate_limited_requests", "0")
        redis_client.delete("metrics:latencies")
    except Exception as e:
        print(f"Redis connection failed: {e}")

    print("VelocityShield Engine is READY.")
    print("--------------------------------------------------")

@app.on_event("shutdown")
def shutdown_event():
    print("VelocityShield Engine shutting down...")
