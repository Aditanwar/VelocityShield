# VelocityShield

VelocityShield is a high-performance API security and acceleration gateway built with FastAPI, Redis, and React. It provides real-time sliding-window rate limiting, cache-aside latency optimization, and developer API key management, backed by a comprehensive telemetry analytics dashboard.

## Key Features

- **Sliding-Window Rate Limiting**: Distributed rate-limiting backed by Redis Sorted Sets (`ZSET`), protecting database and backend microservices from traffic surges.
- **Cache-Aside Latency Optimization**: Intelligent caching layer using Redis, reducing API response times by serving cached database queries.
- **Developer API Key Authorization**: Secure token generation and validation middleware to manage client API access.
- **Real-Time Telemetry & Analytics Dashboard**: Built with React, TailwindCSS, and Recharts to visualize request status codes, cache hit rates, P95/P99 latency distribution, and throughput metrics.
- **System Health Monitoring**: Active heartbeat checks for connected PostgreSQL, Redis, and system resources (CPU, Memory, Uptime).

---

## Architecture Overview

```mermaid
graph TD
    Client["Client Browser / API Client"] -->|HTTP / WS| Frontend["React + Vite Frontend"]
    Client -->|API Requests| Gateway["FastAPI Backend Gateway"]
    
    subgraph gateway_middlewares ["Gateway Middlewares"]
        Logging["Logging Middleware"] --> Cache["Cache Middleware"]
        Cache -->|Cache Miss| RateLimit["Rate Limit Middleware"]
    end
    
    Gateway --> Logging
    Cache -->|Cache Hit| Redis[("Redis Cache / ZSET")]
    RateLimit -->|Authorized & Under Limit| Postgres[("PostgreSQL DB")]
    
    Gateway -->|Live Metrics| Redis
```

---

## Tech Stack

### Backend
- **Framework**: FastAPI (Asynchronous Python)
- **Database**: PostgreSQL (SQLAlchemy ORM)
- **Caching & Rate Limiting**: Redis
- **Security**: PyJWT, secrets token generator
- **Monitoring**: Psutil (System statistics)

### Frontend
- **Framework**: React 19 + TypeScript + Vite
- **Styling**: TailwindCSS
- **Visualizations**: Recharts
- **Icons**: Lucide React

---

## Getting Started

### Prerequisites
- Docker & Docker Compose
- *Alternative*: Python 3.10+ and Node.js 18+ for local manual execution.

### Fast Track (Docker Compose)

The entire multi-container stack can be spun up using a single command:

1. Clone and navigate to the project directory:
   ```bash
   git clone https://github.com/Aditanwar/VelocityShield.git
   cd VelocityShield
   ```

2. Copy the environment configuration:
   ```bash
   cp .env.example .env
   ```

3. Spin up the services:
   ```bash
   docker-compose up --build
   ```

Once fully initialized:
- **Frontend Dashboard**: `http://localhost:3001`
- **Backend API**: `http://localhost:8001`
- **Swagger Documentation**: `http://localhost:8001/docs`

---

## Manual Local Development Setup

If running without Docker, follow these instructions to configure and run the services locally.

### 1. Database & Cache Services
Ensure you have a local PostgreSQL instance and a Redis server running on standard ports (5432 and 6379, respectively). Update the `.env` file values as needed.

### 2. Backend Setup
1. Navigate to the backend directory and create a virtual environment:
   ```bash
   cd backend
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Run the development server:
   ```bash
   uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
   ```

### 3. Frontend Setup
1. Navigate to the frontend directory:
   ```bash
   cd ../frontend
   ```
2. Install package dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev -- --port 3001
   ```

---

## Automated System Verification

We have included a system verification suite to validate rate limiting, cache hits, latencies, and authentication mechanics.

1. Ensure the backend and required services are running.
2. Run the validation script:
   ```bash
   python verify_system.py
   ```

The script will automatically test and output validation results for:
1. System Health Checks
2. Cache Latency Hits vs. Misses
3. API Key Authorization
4. Sliding Window Rate Limiting (threshold blocks and Retry-After headers)
5. Cache Eviction / Flushing

---

## License
Distributed under the MIT License. See `LICENSE` for more information.
