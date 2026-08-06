from sqlalchemy.orm import Session
from sqlalchemy import func, desc, text
from app import models, schemas
import datetime
from typing import List, Optional

# Users
def get_user(db: Session, user_id: int):
    return db.query(models.User).filter(models.User.id == user_id).first()

def get_user_by_email(db: Session, email: str):
    return db.query(models.User).filter(models.User.email == email).first()

def get_users(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.User).offset(skip).limit(limit).all()

def create_user(db: Session, user: schemas.UserCreate):
    db_user = models.User(email=user.email, name=user.name)
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

# Products
def get_product(db: Session, product_id: int):
    return db.query(models.Product).filter(models.Product.id == product_id).first()

def get_products(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.Product).offset(skip).limit(limit).all()

def create_product(db: Session, product: schemas.ProductCreate):
    db_product = models.Product(**product.model_dump())
    db.add(db_product)
    db.commit()
    db.refresh(db_product)
    return db_product

# Orders
def get_order(db: Session, order_id: int):
    return db.query(models.Order).filter(models.Order.id == order_id).first()

def get_orders(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.Order).offset(skip).limit(limit).all()

def create_order(db: Session, order: schemas.OrderCreate):
    product = get_product(db, order.product_id)
    if not product or product.stock < order.quantity:
        return None
    
    total_price = product.price * order.quantity
    product.stock -= order.quantity
    
    db_order = models.Order(
        user_id=order.user_id,
        product_id=order.product_id,
        quantity=order.quantity,
        total_price=total_price,
        status="completed"
    )
    db.add(db_order)
    db.commit()
    db.refresh(db_order)
    return db_order

# API Keys
def get_api_key(db: Session, key: str):
    return db.query(models.ApiKey).filter(models.ApiKey.key == key, models.ApiKey.is_active == True).first()

def get_api_keys(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.ApiKey).offset(skip).limit(limit).all()

def create_api_key(db: Session, api_key: schemas.ApiKeyCreate):
    import secrets
    # Generate token
    token = f"vs_{secrets.token_urlsafe(24)}"
    db_key = models.ApiKey(
        key=token,
        name=api_key.name,
        owner_email=api_key.owner_email,
        is_active=True
    )
    db.add(db_key)
    db.commit()
    db.refresh(db_key)
    return db_key

# Request Logs
def create_request_log(db: Session, log: models.RequestLog):
    db.add(log)
    db.commit()
    db.refresh(log)
    return log

def get_request_logs(
    db: Session,
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
    method: Optional[str] = None,
    path: Optional[str] = None,
    status_code: Optional[int] = None,
    cache_hit: Optional[bool] = None,
    client_ip: Optional[str] = None
):
    query = db.query(models.RequestLog)
    if search:
        query = query.filter(
            (models.RequestLog.path.ilike(f"%{search}%")) |
            (models.RequestLog.client_ip.ilike(f"%{search}%")) |
            (models.RequestLog.api_key_used.ilike(f"%{search}%"))
        )
    if method:
        query = query.filter(models.RequestLog.method == method)
    if path:
        query = query.filter(models.RequestLog.path == path)
    if status_code is not None:
        query = query.filter(models.RequestLog.status_code == status_code)
    if cache_hit is not None:
        query = query.filter(models.RequestLog.cache_hit == cache_hit)
    if client_ip:
        query = query.filter(models.RequestLog.client_ip == client_ip)
    
    total = query.count()
    items = query.order_by(desc(models.RequestLog.timestamp)).offset(skip).limit(limit).all()
    return items, total

def get_request_log(db: Session, log_id: int):
    return db.query(models.RequestLog).filter(models.RequestLog.id == log_id).first()

# Latency Rankings and Percentiles
def get_endpoint_rankings(db: Session) -> List[schemas.LatencyRanking]:
    # Use raw SQL query to compute percentiles cont in group for postgresql
    sql = text("""
        SELECT 
            path,
            method,
            AVG(response_time_ms) as avg_latency_ms,
            MAX(response_time_ms) as max_latency_ms,
            percentile_cont(0.5) WITHIN GROUP (ORDER BY response_time_ms) as p50_ms,
            percentile_cont(0.95) WITHIN GROUP (ORDER BY response_time_ms) as p95_ms,
            percentile_cont(0.99) WITHIN GROUP (ORDER BY response_time_ms) as p99_ms,
            COUNT(*) as request_count
        FROM request_logs
        GROUP BY path, method
        ORDER BY avg_latency_ms DESC
    """)
    result = db.execute(sql).fetchall()
    return [
        schemas.LatencyRanking(
            path=row[0],
            method=row[1],
            avg_latency_ms=round(float(row[2]), 2) if row[2] else 0.0,
            max_latency_ms=round(float(row[3]), 2) if row[3] else 0.0,
            p50_ms=round(float(row[4]), 2) if row[4] else 0.0,
            p95_ms=round(float(row[5]), 2) if row[5] else 0.0,
            p99_ms=round(float(row[6]), 2) if row[6] else 0.0,
            request_count=int(row[7])
        )
        for row in result
    ]

# Analytics - latency summary
def get_latency_percentiles(db: Session):
    sql = text("""
        SELECT 
            percentile_cont(0.5) WITHIN GROUP (ORDER BY response_time_ms) as p50,
            percentile_cont(0.95) WITHIN GROUP (ORDER BY response_time_ms) as p95,
            percentile_cont(0.99) WITHIN GROUP (ORDER BY response_time_ms) as p99,
            AVG(response_time_ms) as avg_latency
        FROM request_logs
    """)
    row = db.execute(sql).fetchone()
    if row and row[0] is not None:
        return {
            "p50": round(float(row[0]), 2),
            "p95": round(float(row[1]), 2),
            "p99": round(float(row[2]), 2),
            "avg": round(float(row[3]), 2)
        }
    return {"p50": 0.0, "p95": 0.0, "p99": 0.0, "avg": 0.0}

# Analytics - traffic timeline (minute-by-minute or hour-by-hour)
def get_traffic_analytics(db: Session, hours: int = 24):
    cutoff = datetime.datetime.utcnow() - datetime.timedelta(hours=hours)
    sql = text(f"""
        SELECT 
            date_trunc('hour', timestamp) as time_bucket,
            COUNT(*) as request_count,
            SUM(CASE WHEN cache_hit = TRUE THEN 1 ELSE 0 END) as hit_count,
            AVG(response_time_ms) as avg_latency_ms
        FROM request_logs
        WHERE timestamp >= :cutoff
        GROUP BY time_bucket
        ORDER BY time_bucket ASC
    """)
    result = db.execute(sql, {"cutoff": cutoff}).fetchall()
    return [
        {
            "timestamp": row[0].isoformat(),
            "requests": int(row[1]),
            "hits": int(row[2]),
            "misses": int(row[1]) - int(row[2]),
            "avg_latency": round(float(row[3]), 2) if row[3] else 0.0
        }
        for row in result
    ]
