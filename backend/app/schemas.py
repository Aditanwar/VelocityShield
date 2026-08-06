from pydantic import BaseModel, EmailStr
from typing import Optional, List, Dict, Any
from datetime import datetime

# User schemas
class UserBase(BaseModel):
    email: EmailStr
    name: str

class UserCreate(UserBase):
    pass

class UserResponse(UserBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

# Product schemas
class ProductBase(BaseModel):
    name: str
    description: Optional[str] = None
    price: float
    stock: int

class ProductCreate(ProductBase):
    pass

class ProductResponse(ProductBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

# Order schemas
class OrderBase(BaseModel):
    user_id: int
    product_id: int
    quantity: int

class OrderCreate(OrderBase):
    pass

class OrderResponse(OrderBase):
    id: int
    total_price: float
    status: str
    created_at: datetime
    user: Optional[UserResponse] = None
    product: Optional[ProductResponse] = None

    class Config:
        from_attributes = True

# API Key schemas
class ApiKeyCreate(BaseModel):
    name: str
    owner_email: EmailStr

class ApiKeyResponse(BaseModel):
    id: int
    key: str
    name: str
    owner_email: EmailStr
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

# Request Log schemas
class RequestLogResponse(BaseModel):
    id: int
    timestamp: datetime
    method: str
    path: str
    query_params: Optional[str] = None
    status_code: int
    response_time_ms: float
    cache_hit: bool
    client_ip: str
    api_key_used: Optional[str] = None
    request_payload: Optional[str] = None
    response_payload: Optional[str] = None

    class Config:
        from_attributes = True

# Latency ranking
class LatencyRanking(BaseModel):
    path: str
    method: str
    avg_latency_ms: float
    max_latency_ms: float
    p50_ms: float
    p95_ms: float
    p99_ms: float
    request_count: int

# Stats summaries
class OverallMetrics(BaseModel):
    total_requests: int
    cache_hits: int
    cache_misses: int
    cache_ratio: float
    rate_limited_requests: int
    average_latency_ms: float
    active_rate_limit_keys: int
    redis_memory_usage_bytes: int

class SystemStatus(BaseModel):
    fastapi_status: str
    postgresql_status: str
    redis_status: str
    fastapi_uptime_seconds: float
    cpu_percent: float
    memory_percent: float
    memory_used_mb: float

class CacheStats(BaseModel):
    total_keys: int
    keys: List[Dict[str, Any]]
    hit_ratio: float
    memory_used: int

class RateLimitStats(BaseModel):
    blocked_ips: List[Dict[str, Any]]
    active_counters: List[Dict[str, Any]]
    total_violations: int
