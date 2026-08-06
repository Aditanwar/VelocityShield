import csv
import io
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from typing import List, Optional
from app import crud, schemas, database, models
from app.middleware.rate_limit import rate_limit
from app.middleware.cache import cached, no_cache

router = APIRouter(prefix="/api")

# Users Endpoints
@router.get("/users", response_model=List[schemas.UserResponse])
def get_users(skip: int = 0, limit: int = 100, db: Session = Depends(database.get_db)):
    return crud.get_users(db, skip=skip, limit=limit)

@router.post("/users", response_model=schemas.UserResponse)
@no_cache() # Don't cache POST
def create_user(user: schemas.UserCreate, db: Session = Depends(database.get_db)):
    db_user = crud.get_user_by_email(db, email=user.email)
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    return crud.create_user(db=db, user=user)

# Products Endpoints
@router.get("/products", response_model=List[schemas.ProductResponse])
@rate_limit(limit=50, window=60) # Customized rate limit
def get_products(skip: int = 0, limit: int = 100, db: Session = Depends(database.get_db)):
    return crud.get_products(db, skip=skip, limit=limit)

@router.get("/products/{product_id}", response_model=schemas.ProductResponse)
@cached(ttl=30) # Custom cache TTL
def get_product(product_id: int, db: Session = Depends(database.get_db)):
    db_product = crud.get_product(db, product_id=product_id)
    if not db_product:
        raise HTTPException(status_code=404, detail="Product not found")
    return db_product

@router.post("/products", response_model=schemas.ProductResponse)
@no_cache()
def create_product(product: schemas.ProductCreate, db: Session = Depends(database.get_db)):
    return crud.create_product(db=db, product=product)

# Orders Endpoints
@router.get("/orders", response_model=List[schemas.OrderResponse])
def get_orders(skip: int = 0, limit: int = 100, db: Session = Depends(database.get_db)):
    return crud.get_orders(db, skip=skip, limit=limit)

@router.post("/orders", response_model=schemas.OrderResponse)
@no_cache()
def create_order(order: schemas.OrderCreate, db: Session = Depends(database.get_db)):
    db_order = crud.create_order(db=db, order=order)
    if not db_order:
        raise HTTPException(status_code=400, detail="Order creation failed: check stock level or product/user validity")
    return db_order

# Latency Analytics & rankings
@router.get("/analytics")
@no_cache() # Always fresh dashboard analytics
def get_analytics(db: Session = Depends(database.get_db)):
    percentiles = crud.get_latency_percentiles(db)
    rankings = crud.get_endpoint_rankings(db)
    traffic = crud.get_traffic_analytics(db, hours=24)
    return {
        "latency_percentiles": percentiles,
        "endpoint_rankings": rankings,
        "traffic_timeline": traffic
    }

# Export request logs as CSV
@router.get("/export/csv")
@no_cache()
def export_csv(db: Session = Depends(database.get_db)):
    # Fetch recent logs (max 1000)
    logs, _ = crud.get_request_logs(db, limit=1000)
    
    # Write to a string buffer
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Headers
    writer.writerow([
        "ID", "Timestamp", "Method", "Path", "Query Params", 
        "Status Code", "Response Time (ms)", "Cache Hit", "Client IP", "API Key"
    ])
    
    # Data rows
    for log in logs:
        writer.writerow([
            log.id, log.timestamp.isoformat(), log.method, log.path, 
            log.query_params or "", log.status_code, log.response_time_ms, 
            log.cache_hit, log.client_ip, log.api_key_used or ""
        ])
    
    output.seek(0)
    response = Response(content=output.getvalue(), media_type="text/csv")
    response.headers["Content-Disposition"] = "attachment; filename=velocityshield_metrics.csv"
    return response

# Get request logs for Request Explorer
@router.get("/logs")
@no_cache()
def get_logs(
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
    method: Optional[str] = None,
    path: Optional[str] = None,
    status_code: Optional[int] = None,
    cache_hit: Optional[bool] = None,
    client_ip: Optional[str] = None,
    db: Session = Depends(database.get_db)
):
    items, total = crud.get_request_logs(
        db, skip=skip, limit=limit, search=search, method=method, 
        path=path, status_code=status_code, cache_hit=cache_hit, client_ip=client_ip
    )
    return {
        "logs": [
            {
                "id": log.id,
                "timestamp": log.timestamp.isoformat(),
                "method": log.method,
                "path": log.path,
                "query_params": log.query_params,
                "status_code": log.status_code,
                "response_time_ms": log.response_time_ms,
                "cache_hit": log.cache_hit,
                "client_ip": log.client_ip,
                "api_key_used": log.api_key_used,
                "request_payload": log.request_payload,
                "response_payload": log.response_payload
            }
            for log in items
        ],
        "total": total
    }

# Request replay endpoint
@router.post("/logs/{log_id}/replay")
@no_cache()
async def replay_request(log_id: int, db: Session = Depends(database.get_db)):
    import httpx
    log = crud.get_request_log(db, log_id)
    if not log:
        raise HTTPException(status_code=404, detail="Log entry not found")

    # Send request locally to uvicorn
    # Use headers, client IP info
    headers = {"X-API-Key": log.api_key_used} if log.api_key_used else {}
    headers["X-VelocityShield-Replay"] = "true"
    
    # Assemble URL (connecting to localhost api port)
    target_url = f"http://localhost:8001{log.path}"
    if log.query_params:
        # Re-attach query params
        # query_params is stored as query string format, parse it if needed
        # inside log.query_params it might look like page=1
        target_url = f"{target_url}?{log.query_params}"

    method = log.method.upper()
    
    try:
        async with httpx.AsyncClient() as client:
            if method == "GET":
                res = await client.get(target_url, headers=headers, timeout=5.0)
            elif method == "POST":
                payload = json.loads(log.request_payload) if log.request_payload else None
                res = await client.post(target_url, json=payload, headers=headers, timeout=5.0)
            elif method == "PUT":
                payload = json.loads(log.request_payload) if log.request_payload else None
                res = await client.put(target_url, json=payload, headers=headers, timeout=5.0)
            else:
                raise HTTPException(status_code=400, detail=f"Method {method} not supported for replay")
            
            # Read JSON or text response
            try:
                res_content = res.json()
            except Exception:
                res_content = res.text

            return {
                "status_code": res.status_code,
                "headers": dict(res.headers),
                "payload": res_content,
                "replay_url": target_url
            }
    except Exception as e:
         raise HTTPException(status_code=500, detail=f"Replay execution failed: {str(e)}")

# API Key creation
@router.post("/keys", response_model=schemas.ApiKeyResponse)
@no_cache()
def create_api_key(api_key: schemas.ApiKeyCreate, db: Session = Depends(database.get_db)):
    return crud.create_api_key(db=db, api_key=api_key)

@router.get("/keys", response_model=List[schemas.ApiKeyResponse])
@no_cache()
def list_api_keys(db: Session = Depends(database.get_db)):
    return crud.get_api_keys(db)

# Telemetry verification route
@router.get("/test-limit")
@no_cache()
@rate_limit(limit=5, window=10)
def test_limit():
    return {"status": "ok", "message": "This endpoint is rate limited but not cached"}
