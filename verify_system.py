import time
import sys
import httpx

API_URL = "http://localhost:8001"

def run_tests():
    print("==================================================")
    print("VelocityShield Engine Verification Script")
    print("==================================================")

    # Use httpx client
    with httpx.Client(base_url=API_URL, timeout=10.0) as client:
        # 1. Health check
        print("\n[Step 1] Checking system health endpoint...")
        try:
            res = client.get("/health")
            if res.status_code == 200:
                health = res.json()
                print(f"-> System status: {health['status'].upper()}")
                print(f"-> PostgreSQL database check: {health['postgres']['status'].upper()} (ping: {health['postgres']['latency_ms']}ms)")
                print(f"-> Redis cache check: {health['redis']['status'].upper()} (ping: {health['redis']['latency_ms']}ms)")
            else:
                print(f"-> Health check failed with status code: {res.status_code}")
                sys.exit(1)
        except Exception as e:
            print(f"-> API offline or unreachable: {e}")
            print("Please make sure docker containers or local dev servers are running.")
            sys.exit(1)

        # 2. Cache Validation
        print("\n[Step 2] Flushing cache and testing Redis response caching...")
        client.post("/cache/flush")
        # Miss
        res1 = client.get("/api/products/1")
        time_miss = float(res1.headers.get("X-VelocityShield-Latency-MS", 0))
        cache_header1 = res1.headers.get("X-Cache", "NONE")
        print(f"-> Request 1 (miss): Status {res1.status_code}, Cache Header: {cache_header1}, Latency: {time_miss}ms")
        
        # Hit (immediate repeat request)
        res2 = client.get("/api/products/1")
        time_hit = float(res2.headers.get("X-VelocityShield-Latency-MS", 0))
        cache_header2 = res2.headers.get("X-Cache", "NONE")
        print(f"-> Request 2 (hit):  Status {res2.status_code}, Cache Header: {cache_header2}, Latency: {time_hit}ms")
        
        assert cache_header1 == "MISS", "First query should be a cache miss"
        assert cache_header2 == "HIT", "Second query should be a cache hit"
        assert time_hit < time_miss, "Cached hits should be significantly faster than cache misses"
        print("-> Caching validation: PASSED")

        # 3. API Key Authorization
        print("\n[Step 3] Creating and testing Developer API Keys...")
        res_key = client.post("/api/keys", json={
            "name": "Verification Test Runner",
            "owner_email": "test.runner@velocityshield.io"
        })
        key_data = res_key.json()
        api_key = key_data["key"]
        print(f"-> API Key generated: {api_key} for {key_data['owner_email']}")
        
        # Request using key
        res_auth = client.get("/api/products", headers={"X-API-Key": api_key})
        print(f"-> Authenticated API request status: {res_auth.status_code}")
        assert res_auth.status_code == 200, "Authenticated request should succeed"
        print("-> API Key authorization: PASSED")

        # 4. Rate Limiting Validation
        print("\n[Step 4] Testing Sliding Window Rate Limiting (threshold = 5 requests)...")
        # Querying /api/test-limit which is decorated with no_cache and rate_limit(limit=5, window=10)
        limit_triggered = False
        retry_after = 0
        
        print("-> Launching traffic load (sending rapid queries)...")
        for i in range(8):
            res_lim = client.get("/api/test-limit", headers={"X-API-Key": api_key})
            if res_lim.status_code == 429:
                limit_triggered = True
                data = res_lim.json()
                retry_after = data.get("retry_after")
                print(f"-> Blocked at request #{i+1}: Status 429 (Rate Limit Exceeded). Retry-After: {retry_after}s")
                break
                
        assert limit_triggered, "Rate limiting should trigger HTTP 429 after 5 requests in 10s"
        print("-> Rate Limiting validation: PASSED")

        # 5. Flush Registry
        print("\n[Step 5] Checking Cache Flush capabilities...")
        res_flush = client.post("/cache/flush")
        print(f"-> Flush response status: {res_flush.status_code}, msg: {res_flush.json()['message']}")
        res_check = client.get("/api/products/1")
        print(f"-> Query after flush cache: {res_check.headers.get('X-Cache')}")
        assert res_check.headers.get("X-Cache") == "MISS", "Should miss cache post-flush"
        print("-> Cache Purge verification: PASSED")

    print("\n==================================================")
    print("ALL VERIFICATIONS COMPLETED SUCCESSFULLY!")
    print("VelocityShield performance stack is 100% verified.")
    print("==================================================")

if __name__ == "__main__":
    run_tests()
