import datetime
import random
from sqlalchemy.orm import Session
from app import models

def seed_data(db: Session):
    # Check if database already has users/products
    if db.query(models.User).first() is not None:
        print("Database already seeded. Skipping...")
        return

    print("Seeding database with initial data...")

    # 1. Add Users
    users = [
        models.User(email="alex.dev@velocityshield.io", name="Alex Carter"),
        models.User(email="sarah.sre@velocityshield.io", name="Sarah Jenkins"),
        models.User(email="david.ops@velocityshield.io", name="David Kim"),
        models.User(email="elena.cloud@velocityshield.io", name="Elena Rostova"),
        models.User(email="marcus.backend@velocityshield.io", name="Marcus Aurelius"),
    ]
    for u in users:
        db.add(u)
    db.commit()

    # 2. Add Products (Infrastructure-themed items for VelocityShield)
    products = [
        models.Product(name="Edge CDN Accelerator", description="Global low-latency edge caching node", price=49.00, stock=500),
        models.Product(name="Redis Cluster Premium", description="Fully managed in-memory Redis cluster", price=120.00, stock=50),
        models.Product(name="Postgres DB Shield", description="High-availability database replica cluster", price=299.00, stock=20),
        models.Product(name="API Gateway Routing", description="Dynamic reverse proxy with rate limiting", price=15.00, stock=1000),
        models.Product(name="AI Query Cache Optimizer", description="LLM semantic query caching engine", price=89.00, stock=150),
    ]
    for p in products:
        db.add(p)
    db.commit()

    # 3. Add Orders
    db_users = db.query(models.User).all()
    db_products = db.query(models.Product).all()

    for _ in range(15):
        u = random.choice(db_users)
        p = random.choice(db_products)
        qty = random.randint(1, 3)
        price = p.price * qty
        order = models.Order(
            user_id=u.id,
            product_id=p.id,
            quantity=qty,
            total_price=price,
            status=random.choice(["completed", "pending", "completed"])
        )
        db.add(order)
    db.commit()

    # 4. Generate API keys
    api_keys = [
        models.ApiKey(key="vs_test_key_alex_carter_908", name="Alex Dev Key", owner_email="alex.dev@velocityshield.io", is_active=True),
        models.ApiKey(key="vs_test_key_sarah_jenkins_735", name="Sarah SRE Key", owner_email="sarah.sre@velocityshield.io", is_active=True)
    ]
    for k in api_keys:
        db.add(k)
    db.commit()

    # 5. Add historical Request Logs (for analytics charts)
    print("Generating simulated telemetry logs...")
    paths = [
        ("/api/products", "GET"),
        ("/api/products", "GET"),
        ("/api/users", "GET"),
        ("/api/orders", "GET"),
        ("/api/analytics", "GET"),
        ("/api/products/1", "GET"),
        ("/api/products/2", "GET")
    ]
    
    ips = ["192.168.1.100", "8.8.8.8", "1.1.1.1", "172.16.2.33", "204.14.88.5"]
    keys = ["vs_test_key_alex_carter_908", "vs_test_key_sarah_jenkins_735", None]
    
    now = datetime.datetime.utcnow()
    logs_to_add = []

    # Generate logs over the past 24 hours
    for hr in range(24, 0, -1):
        bucket_time = now - datetime.timedelta(hours=hr)
        # Random number of requests in this hour
        num_reqs = random.randint(5, 20)
        for _ in range(num_reqs):
            path, method = random.choice(paths)
            status = random.choice([200, 200, 200, 200, 201, 400, 429, 500])
            cache_hit = random.choice([True, False, False]) if status == 200 else False
            
            # Hit response is quick, miss is slower
            if status == 429:
                latency = random.uniform(1.0, 5.0)
            elif cache_hit:
                latency = random.uniform(1.5, 6.0)
            else:
                latency = random.uniform(40.0, 180.0)
                if path == "/api/analytics":
                    latency += random.uniform(100.0, 300.0) # database aggregate is heavier

            random_mins = random.randint(0, 59)
            random_secs = random.randint(0, 59)
            log_time = bucket_time.replace(minute=random_mins, second=random_secs)

            log = models.RequestLog(
                timestamp=log_time,
                method=method,
                path=path,
                query_params="page=1" if path == "/api/products" and random.choice([True, False]) else None,
                status_code=status,
                response_time_ms=round(latency, 2),
                cache_hit=cache_hit,
                client_ip=random.choice(ips),
                api_key_used=random.choice(keys),
                request_payload=None,
                response_payload=None
            )
            logs_to_add.append(log)

    db.bulk_save_objects(logs_to_add)
    db.commit()
    print(f"Successfully generated {len(logs_to_add)} simulated telemetry logs.")
