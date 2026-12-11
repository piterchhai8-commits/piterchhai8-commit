# CHENLLA Production Deployment & Operations Guide
# Tagline: "Watch. Create. Share."

This comprehensive guide details the production architecture, environment configuration, persistent storage, security hardening, high-performance video delivery, monitoring, and operational procedures for **CHENLLA**.

---

## 1. Executive Summary & Production Readiness Overview

CHENLLA is an enterprise-ready, high-concurrency video sharing platform architected on Node.js, Express, React, TypeScript, and Vite. STEPS 1 through 10 established core capabilities:
- Multi-role authentication (User, Creator, Administrator) with bcrypt hashing and JWT.
- Channel profiles, subscriber management, notifications, and Creator Studio.
- Search with autocomplete, category exploration, and real-time recommendation feeds.
- Playlist management, watch history with progress persistence, and Watch Later queues.
- Comprehensive Content Moderation & Safety Audit Suite (reports, DMCA takedowns, spam heuristic filters, audit trails, and database referential integrity checks).

**Step 11 Production Readiness Highlights:**
- **Zero-Secret Leakage**: Automatic JSON structured logging with recursive key redaction (`[REDACTED]`) for credentials, tokens, cookies, and authorization headers.
- **Fail-Safe Startup Validation**: Startup environment validator verifies configuration parameters before accepting traffic.
- **Atomic Data Durability**: File persistence engine uses atomic temporary write-and-rename mechanics to prevent database corruption during unexpected host shutdowns.
- **Automated Disaster Recovery**: Integrated snapshot backup and restore system with retention pruning.
- **Pluggable Multi-Cloud Storage**: Seamless abstraction supporting local durable volumes, AWS S3, or Google Cloud Storage with CDN delivery.
- **HTTP 206 Byte-Range Streaming**: Optimized seekable video delivery with boundary checks and access control.
- **Pluggable Rate Limiting**: In-memory sliding window limiter with auto-cleaning or distributed Redis cluster support.
- **Zero-Downtime Graceful Shutdown**: `SIGTERM` / `SIGINT` connection draining with 10-second request termination timers.

---

## 2. Server & Runtime Prerequisites

| Component | Minimum Specification | Recommended Production Spec |
| :--- | :--- | :--- |
| **Node.js** | `>= 20.12.0 LTS` | `22.x LTS (Iron)` |
| **NPM** | `>= 10.0.0` | `>= 10.8.0` |
| **Operating System** | Linux (Ubuntu 22.04 LTS / Debian 12 / Alpine 3.19) | Ubuntu 24.04 LTS / Debian 12 |
| **CPU** | 1 vCPU (2.0 GHz) | 2 to 4 vCPUs |
| **RAM** | 1 GB | 2 GB to 4 GB |
| **Persistent Storage**| 20 GB SSD (volume mount) | 100 GB+ NVMe SSD or Object Storage (S3/GCS) |
| **Network** | 100 Mbps egress | 1 Gbps+ egress with CDN edge caching |

---

## 3. Environment Variables Matrix

All configuration parameters are listed below. Required variables must be injected via your container orchestration or cloud secret manager (e.g. Google Secret Manager, AWS Secrets Manager, Kubernetes Secrets).

| Variable Name | Type | Default Value | Required in Prod | Description & Fallback Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `NODE_ENV` | `string` | `development` | **Yes** | Execution mode (`production`, `development`, `test`). When `production`, activates JSON logging, security error masking, and strict CORS. |
| `PORT` | `number` | `3000` | No | Listening port for the HTTP server. Automatically respected by Cloud Run / Render / Heroku. |
| `JWT_SECRET` | `string` | *None* | **Yes** | 256-bit cryptographic secret for signing JSON Web Tokens. **Must be >= 32 characters in production**. Startup fails if missing or set to placeholder. |
| `APP_URL` | `string` | `http://localhost:3000` | **Yes** | Public origin URL for absolute asset links and CORS allowlisting (e.g. `https://chenlla.com`). |
| `CHENLLA_DOMAIN` | `string` | `chenlla.com` | **Yes** | Canonical apex/subdomain for cookie scoping, brand links, and CORS headers. |
| `STORAGE_PROVIDER` | `string` | `local` | No | Storage backend: `local` (durable volume), `s3` (AWS S3), or `gcs` (Google Cloud Storage). |
| `STORAGE_BUCKET` | `string` | `chenlla-media-bucket` | Only if S3/GCS | Target cloud bucket name. Unused when `STORAGE_PROVIDER=local`. |
| `STORAGE_CDN_DOMAIN` | `string` | *None* | No | Custom CDN hostname (e.g. `cdn.chenlla.com`) prepended to media streaming URLs. |
| `RATE_LIMITER_PROVIDER`| `string` | `memory` | No | Backend for rate limiting: `memory` (sliding window per-process) or `redis` (multi-instance cluster). |
| `REDIS_URL` | `string` | *None* | Only if Redis | Redis URI (`redis://user:pass@host:6379`). If unreachable or unset, falls back safely to in-memory limiting. |
| `LOG_LEVEL` | `string` | `info` | No | Log verbosity (`debug`, `info`, `warn`, `error`). In production, defaults to `info`. |
| `GEMINI_API_KEY` | `string` | *None* | No | Server-side API key for optional Google Gemini multimodal integrations. |

---

## 4. Production Build & Startup Procedures

### 4.1 Build Step
To compile frontend client assets and server bundle for production:
```bash
npm run build
```
This triggers:
1. `vite build`: Bundles the React application into optimized static assets in `/dist`.
2. `esbuild server.ts`: Bundles the Node.js Express server into `/dist/server.cjs` with external dependencies mapped.

### 4.2 Production Server Execution
```bash
export NODE_ENV=production
export JWT_SECRET="your_secure_32_character_random_hex_string_here"
export APP_URL="https://chenlla.com"
export CHENLLA_DOMAIN="chenlla.com"
npm start
```
`npm start` executes `node dist/server.cjs`, listening on `0.0.0.0:${PORT:-3000}`.

### 4.3 Containerfile / Dockerfile Reference
```dockerfile
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY package*.json ./
RUN npm ci --only=production
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/data ./data
COPY --from=builder /app/uploads ./uploads

VOLUME ["/app/data", "/app/uploads"]
EXPOSE 3000
USER node
CMD ["node", "dist/server.cjs"]
```

---

## 5. Database Persistence, Backups & Disaster Recovery

### 5.1 Storage Architecture & Atomic File Writes
The application uses a persistent document store located at `/app/data/chenlla_db.json`. 
- **Atomic Operations**: Database updates write to an isolated temporary file (`chenlla_db.json.tmp.<timestamp>`) and execute an OS-level atomic file replacement (`fs.renameSync`). This eliminates partial-write corruption during host restarts or process killed signals.
- **Referential Integrity Audit**: Every boot executes `dbService.auditDatabaseIntegrity()`, automatically cleaning orphaned records, deduplicating composite keys, and repairing relation links.

### 5.2 Automated Snapshot Backups
- **Automated Directory**: Snapshots are created under `/app/data/backups/chenlla_backup_<timestamp>.json`.
- **Retention Schedule**: Automated retention keeps the 10 most recent snapshots; older snapshots are safely pruned to prevent disk saturation.
- **Admin Backup Endpoint**: Authorized administrators can trigger snapshots via:
  ```bash
  curl -X POST https://chenlla.com/api/admin/backups \
    -H "Authorization: Bearer <ADMIN_JWT_TOKEN>"
  ```

### 5.3 Point-In-Time Disaster Recovery Restore
In the event of accidental data deletion or hardware migration:
1. List available snapshots:
   ```bash
   curl https://chenlla.com/api/admin/backups \
     -H "Authorization: Bearer <ADMIN_JWT_TOKEN>"
   ```
2. Restore from snapshot:
   ```bash
   curl -X POST https://chenlla.com/api/admin/backups/restore \
     -H "Authorization: Bearer <ADMIN_JWT_TOKEN>" \
     -H "Content-Type: application/json" \
     -d '{"filename": "chenlla_backup_2026-10-22T08-00-00-000Z.json"}'
   ```
3. The restore operation verifies schema validity, reloads the in-memory cache, commits the snapshot to disk atomically, and executes an automated referential integrity audit.

---

## 6. Media Storage & Object Storage Configuration

CHENLLA provides a pluggable media storage abstraction (`server/storageProvider.ts`):

### 6.1 Local Persistent Volumes (`STORAGE_PROVIDER=local`)
- Default out-of-the-box mode.
- Requires mounting persistent volumes to `/app/uploads` (`uploads/videos`, `uploads/thumbnails`, `uploads/images`).
- Strict directory traversal guards: paths are verified using `path.resolve` and checked against parent directories.

### 6.2 AWS S3 or Cloudflare R2 (`STORAGE_PROVIDER=s3`)
- Export `STORAGE_PROVIDER=s3` and `STORAGE_BUCKET=your-bucket-name`.
- Optionally configure `STORAGE_CDN_DOMAIN=cdn.chenlla.com`.
- Videos stream directly or via CloudFront/Cloudflare CDN, reducing server egress costs and latency.

### 6.3 Google Cloud Storage (`STORAGE_PROVIDER=gcs`)
- Export `STORAGE_PROVIDER=gcs` and `STORAGE_BUCKET=your-gcs-bucket`.
- Connects through Google Cloud identity on Cloud Run or GKE with no hardcoded keys.

---

## 7. Security Hardening & Zero-Leakage Audit

### 7.1 Secret Masking & Structured Logging
- The custom logger (`server/logger.ts`) intercepts all log messages.
- Recursively redacts sensitive keys: `password`, `passwordhash`, `token`, `authorization`, `jwt_secret`, `secret`, `apikey`, `cookie`, `credential`, `bearer`.
- In production, outputs one-line JSON documents with ISO timestamps, severity levels, and sanitized metadata compatible with CloudWatch, Datadog, and Google Cloud Logging.

### 7.2 Strict Server-Side Authorization & RBAC
- Role verification (`requireAuth`, `requireCreator`, `requireAdmin`) executes strictly on the server; client-provided roles are never trusted.
- Self-privilege escalation is blocked on user registration and profile updates.
- Passwords are encrypted with `bcrypt` (10 salt rounds).

### 7.3 Security Headers & CORS Enforcement
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN`
- `X-XSS-Protection: 1; mode=block`
- `Referrer-Policy: strict-origin-when-cross-origin`
- Origin-restricted CORS: Only requests matching `APP_URL`, `CHENLLA_DOMAIN`, or localhost are granted access credentials.

---

## 8. High-Performance Video Streaming

### 8.1 HTTP 206 Partial Content (Byte-Range Protocol)
CHENLLA streams videos through `streamVideoFile` (`server/storage.ts`):
1. **Range Header Parsing**: Supports `bytes=0-1024`, `bytes=50000-`, and suffix ranges `bytes=-1024`.
2. **Proper Headers**:
   - `HTTP/1.1 206 Partial Content`
   - `Content-Range: bytes <start>-<end>/<total>`
   - `Accept-Ranges: bytes`
   - `Content-Length: <chunk-size>`
   - `Content-Type: video/mp4` (or `video/webm`, `video/quicktime`)
   - `Cache-Control: public, max-age=3600`
3. **Invalid Range Protection**: Returns `HTTP 416 Range Not Satisfiable` with `Content-Range: bytes */<total>` when requested bytes exceed file boundaries.
4. **Access Control Enforcement**: Deleted, removed, or private videos cannot be streamed without appropriate authorization.

---

## 9. Rate Limiting & Multi-Instance Scaling

### 9.1 Sliding Window Limiters
- **Authentication Endpoints**: Max 30 attempts per minute per IP.
- **Search Endpoints**: Max 120 queries per minute per IP.
- Emits standard response headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `X-RateLimit-Reset`.

### 9.2 Redis Cluster Integration
- Set `RATE_LIMITER_PROVIDER=redis` and `REDIS_URL=redis://...` to coordinate rate limits across multiple horizontally scaled instances.
- If Redis connection drops, the limiter falls back gracefully to in-memory sliding window counters without dropping legitimate user traffic.

---

## 10. Reverse Proxy, Custom Domain & TLS/HTTPS Setup

Always terminate TLS/HTTPS at a reverse proxy (e.g. Nginx, Cloudflare, or AWS ALB).

### Sample Nginx Configuration
```nginx
server {
    listen 80;
    server_name chenlla.com www.chenlla.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name chenlla.com www.chenlla.com;

    ssl_certificate /etc/letsencrypt/live/chenlla.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/chenlla.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    client_max_body_size 500M;

    # Static assets caching
    location /assets/ {
        proxy_pass http://127.0.0.1:3000/assets/;
        proxy_cache_valid 200 30d;
        add_header Cache-Control "public, max-age=2592000, immutable";
    }

    # Video streaming & API reverse proxy
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
        proxy_read_timeout 600s;
        proxy_send_timeout 600s;
    }
}
```

---

## 11. Monitoring, Health Checks & Observability

### 11.1 Probes
1. **Liveness Probe**: `GET /api/health`
   - Verifies process health and Node.js event loop availability.
   - Response: `200 OK`
     ```json
     {
       "status": "ok",
       "platform": "CHENLLA Video Sharing Engine",
       "uptime": 86420,
       "timestamp": "2026-10-22T08:00:00.000Z"
     }
     ```
2. **Readiness Probe**: `GET /api/health/ready`
   - Verifies both the database query engine and storage provider are operational.
   - Response: `200 OK` (when dependencies are healthy) or `503 Service Unavailable` (if degraded).
     ```json
     {
       "status": "ready",
       "checks": {
         "database": "ok",
         "storage": "ok"
       },
       "timestamp": "2026-10-22T08:00:00.000Z"
     }
     ```

### 11.2 Key Metrics to Monitor
- HTTP status code distribution (4xx/5xx error rates).
- p95 and p99 response latencies for video stream endpoints.
- Disk usage on `/app/data` and `/app/uploads`.
- Memory RSS / Heap used (alert if sustained above 85%).

---

## 12. Graceful Shutdown & Zero-Downtime Deployments

Upon receiving `SIGTERM` or `SIGINT` signals:
1. Stops accepting new inbound HTTP connections (`server.close()`).
2. Flushes any pending file writes to disk.
3. Allows in-flight HTTP requests and upload transfers up to 10 seconds to finish.
4. Exits with code `0` cleanly.
5. If requests hang beyond the 10-second timeout, forces process exit with code `1`.

---

## 13. Troubleshooting & Common Pitfalls

| # | Symptom | Root Cause | Exact Resolution |
|---|:---|:---|:---|
| 1 | **Server exits on startup in production** | `JWT_SECRET` is unset, default, or < 32 characters | Set `JWT_SECRET` in environment variables with a 32+ character random string. |
| 2 | **503 Service Unavailable on /api/health/ready** | Storage directory or database file inaccessible | Verify read/write permissions on `/app/data` and `/app/uploads` directories. |
| 3 | **Video fails to seek or scrubber skips** | Reverse proxy buffering Range responses | Set `proxy_buffering off;` and verify `Accept-Ranges: bytes` header is preserved. |
| 4 | **413 Payload Too Large on video upload** | Reverse proxy or client size limit exceeded | Set `client_max_body_size 500M;` in Nginx / ingress controller configuration. |
| 5 | **CORS error on frontend API requests** | `APP_URL` does not match client domain | Update `APP_URL` and `CHENLLA_DOMAIN` to match the exact protocol and hostname. |
| 6 | **429 Too Many Requests on auth/search** | Client exceeded rate limit window | Inspect client IP header forwarding (`X-Forwarded-For`) to ensure reverse proxy is not masquerading client IPs. |
| 7 | **Database changes lost after container restart** | Ephemeral container disk used | Attach persistent volume mount to `/app/data` and `/app/uploads`. |
| 8 | **Static assets 404 in production** | `npm run build` was not executed before `npm start` | Run `npm run build` so Vite compiles bundles into `/dist`. |
| 9 | **Database corruption on sudden node reboot** | Non-atomic writes on older engine | CHENLLA's atomic write-and-rename mechanics now prevent this automatically. Run `POST /api/admin/repair` to verify integrity. |
| 10 | **Uploaded thumbnail not visible** | Public static directory path mapping mismatch | Verify `/uploads/thumbnails` volume is mounted and readable by the Node process. |

---

## 14. Production Smoke-Test Checklist

Perform these verifiable validation steps following any production deployment:

- [ ] **Liveness Check**: Verify `GET /api/health` returns `HTTP 200` with `status: "ok"`.
- [ ] **Readiness Check**: Verify `GET /api/health/ready` returns `HTTP 200` with `database: "ok"` and `storage: "ok"`.
- [ ] **Security Headers**: Verify `curl -I https://chenlla.com` includes `X-Content-Type-Options: nosniff` and `X-Frame-Options: SAMEORIGIN`.
- [ ] **Secret Protection**: Verify no secrets appear in logs or public responses (`grep -i jwt_secret server logs`).
- [ ] **Authentication**: Log in with credentials and verify valid JWT token is returned without sensitive user fields.
- [ ] **Video Streaming**: Request video with `Range: bytes=0-1024` and confirm `HTTP 206 Partial Content` response.
- [ ] **Seeking Verification**: Request seek range `Range: bytes=500000-` and confirm correct byte delivery.
- [ ] **Rate Limiting**: Execute bursts on `/api/search` and verify `X-RateLimit-*` headers are populated.
- [ ] **Admin Authorization**: Verify non-admin accounts receive `HTTP 403 Forbidden` on `/api/admin/*`.
- [ ] **Database Persistence**: Restart process, create record, and confirm state survives restarts.
- [ ] **Snapshot Backup**: Execute `POST /api/admin/backups` and confirm snapshot appears in `/app/data/backups/`.
- [ ] **Graceful Shutdown**: Send `kill -SIGTERM <pid>` and confirm zero aborted in-flight requests.

---

## 15. Zero-Budget Deployment Guide: Render Free Web Service ($0/Month)

This guide provides instructions for deploying CHENLLA on Render's Free tier without incurring hosting fees, including step-by-step guidance for beginners managing deployments from an Android smartphone or web browser.

### 15.1 Deployment Readiness Status
- **Codebase Readiness**: 100% build-ready. Single full-stack Node.js process serving React frontend static assets from `dist/` and Express API endpoints.
- **Port Binding**: Automatically binds to `0.0.0.0` on the platform-supplied `PORT` environment variable.
- **Engine Compatibility**: Node.js `>=20.0.0` compatible (`dist/server.cjs` bundled via esbuild).
- **Target Cost**: **$0.00 / month**.

### 15.2 Exact Build and Start Commands
In the Render Web Service configuration, set the following commands:
- **Build Command**:
  ```bash
  npm ci --legacy-peer-deps --include=dev && npm run build
  ```
  *(Installs locked dependencies even when `NODE_ENV=production` is set, compiles client React bundles with Vite into `dist/`, and bundles `server.ts` into `dist/server.cjs`)*
- **Start Command**:
  ```bash
  npm start
  ```
  *(Executes `node dist/server.cjs`)*

### 15.3 Required Environment Variables
Configure the following variable **NAMES** in the Render Dashboard (**do not paste real secrets in public discussions or chat**):

| Variable Name | Required Value / Template | Notes |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Enforces production optimizations, JSON logging, and security headers |
| `JWT_SECRET` | Any random 32+ character string | Cryptographic key for signing user session tokens (min 32 chars) |
| `APP_URL` | `https://your-service-name.onrender.com` | Your assigned Render URL (or custom domain) |
| `CHENLLA_DOMAIN` | `onrender.com` | Primary domain name for cookie and CORS matching |

### 15.4 Free Tier Limitations & Operational Warnings
1. **Container Sleep Behavior (Cold Starts)**:
   - Render Free Web Services automatically spin down into a sleep state after **15 minutes of inactivity**.
   - The first incoming request will wake the container, which takes approximately **45 to 55 seconds** to complete. Subsequent requests respond instantly.
2. **Ephemeral Filesystem (Data Durability Warning)**:
   - Render Free Web Services run on stateless containers with ephemeral disks.
   - **Crucial Warning**: Any files written to the local disk during runtime (e.g. `data/chenlla_db.json` and local video files in `uploads/videos/`) will be **reset to the repository's initial state** whenever the service sleeps, restarts, or redeploys!
   - *Why the demo works:* Pre-seeded sample videos (4K HDR cinema, tech masterclass, analog synth jam) stream from durable external cloud URLs (`commondatastorage.googleapis.com`), ensuring initial showcase videos always play reliably even on ephemeral free instances.
   - *For real persistent users:* See Section 15.6 below for zero-cost persistent storage options.
3. **Monthly Free Allowance**:
   - Render grants **750 free instance hours per month** for Free Web Services, which is sufficient to keep a single service deployed all month.

### 15.5 Beginner Step-by-Step Setup (from an Android Phone or Mobile Browser)
You can deploy and manage CHENLLA entirely using Google Chrome or any browser on an Android device:

1. **Step 1: Sign up on Render**
   - Open Chrome on your Android phone and navigate to [https://render.com](https://render.com).
   - Tap **Get Started** and sign in using your GitHub or GitLab account.
2. **Step 2: Create a New Web Service**
   - Tap the **+ New** button at the top right of the dashboard.
   - Select **Web Service**.
   - Under "Connect a repository", select your CHENLLA project repository.
3. **Step 3: Configure Settings**
   - **Name**: Enter `chenlla` (or your preferred project name).
   - **Region**: Choose the region closest to you (e.g. Singapore, Oregon, Frankfurt).
   - **Branch**: Select `main`.
   - **Runtime**: Select **Node**.
   - **Build Command**: Enter `npm ci --legacy-peer-deps --include=dev && npm run build`.
   - **Start Command**: Enter `npm start`.
   - **Instance Type**: Select **Free** ($0/month).
4. **Step 4: Add Environment Variables**
   - Scroll down to the **Environment Variables** section.
   - Tap **Add Environment Variable** for each:
     - `NODE_ENV` = `production`
     - `JWT_SECRET` = *(Generate a 32+ character random string, e.g. using a password manager)*
     - `APP_URL` = `https://<your-service-name>.onrender.com`
     - `CHENLLA_DOMAIN` = `onrender.com`
5. **Step 5: Deploy**
   - Tap **Create Web Service**.
   - Render will automatically trigger the build pipeline (`npm ci --legacy-peer-deps --include=dev && npm run build`), install locked packages, and launch `node dist/server.cjs`.
   - Monitor the deploy log in your browser. Once you see `CHENLLA Engine running on http://0.0.0.0:10000`, tap the assigned URL at the top left to view your live app!

### 15.6 Free-Tier Video Storage & Persistent Database Plan ($0/Month)
To avoid losing uploaded videos and registered users when the free Render container sleeps, connect these free external services:

1. **Free Video & Media Storage (Cloudflare R2 or Backblaze B2)**:
   - **Cloudflare R2**: 10 GB of storage for **$0/month** with **$0 egress bandwidth fees** (unlimited free video streaming bandwidth up to 10 GB stored).
   - **Backblaze B2**: 10 GB free storage with 3x daily bandwidth.
   - *How to connect:* In Render environment variables, set:
     - `STORAGE_PROVIDER` = `s3`
     - `STORAGE_BUCKET` = `your-r2-bucket-name`
     - `STORAGE_CDN_DOMAIN` = `your-r2-custom-domain.com`
2. **Free Managed Relational Database (Neon or Supabase)**:
   - **Neon Serverless Postgres**: Free 500 MB persistent PostgreSQL database with automatic connection pooling.
   - **Supabase**: Free 500 MB database and 1 GB file storage.
   - *Advantage:* Relational data persists independently of container restarts and sleeps.

### 15.7 Health-Check Verification & Monitoring
After deployment, verify that your service is healthy using your phone browser:
- **Liveness Probe**: Visit `https://your-service-name.onrender.com/api/health`
  - Expected: `{"status":"ok","platform":"CHENLLA Video Sharing Engine",...}` (HTTP 200)
- **Readiness Probe**: Visit `https://your-service-name.onrender.com/api/health/ready`
  - Expected: `{"status":"ready","checks":{"database":"ok","storage":"ok"},...}` (HTTP 200)
- **Render Dashboard Metrics**:
  - The **Metrics** tab displays CPU, memory usage (must stay under 512 MB), and HTTP bandwidth.

### 15.8 One-Tap Rollback Instructions
If a new deploy causes an issue:
1. Open the Render Dashboard on your phone.
2. Tap on your **chenlla** Web Service.
3. Tap the **Events** or **Deploys** tab.
4. Locate the previous successful deploy.
5. Tap the three dots (`...`) next to that deploy and select **Rollback to this deploy**.

### 15.9 Checklist: What Must Be Done Before Public User Launch
Before inviting public creators and viewers to upload personal videos:
- [ ] Connect Cloudflare R2 or persistent S3-compatible storage so uploaded videos are not lost upon container sleep.
- [ ] Verify that `JWT_SECRET` is a secure 32+ character random string stored only in Render's secret manager.
- [ ] Test video playback on mobile 4G/5G connections (verifying seek/scrubbing via HTTP 206 Partial Content).
- [ ] Add a custom domain with free SSL (e.g., `chenlla.com` via Cloudflare or Render free custom domain).
- [ ] Monitor memory usage to ensure it remains below the 512 MB free tier ceiling.

---

## 16. Step 14: Persistent Database & Cloudflare R2 Media Storage Architecture ($0/Month)

This section provides the production blueprint for transitioning CHENLLA from an ephemeral demonstration to a YouTube-style persistent media platform at **$0/month initial cost**.

### 16.1 Target Free-Tier Architecture Overview

```
                      [Global Viewers & Creators]
                                   |
           +-----------------------+-----------------------+
           | (Web & API Requests)                          | (Video Streaming & Range Requests)
           v                                               v
 [Render Free Web Service]                       [Cloudflare R2 Edge CDN]
 - Node.js + Express + React                     - 10 GB Free Storage
 - Zero-cost ($0/mo, 512MB RAM)                  - $0 Egress Bandwidth Fees
 - Serves API & HTML/JS/CSS                      - Native HTTP 206 Byte-Range Seeking
           |                                               ^
           | (Optional Persistent DB)                      | (S3-Compatible Uploads)
           v                                               |
 [Neon Serverless PostgreSQL] -----------------------------+
 - 500 MB Free Tier
 - Survives Container Restarts & Sleeps
 - Connection Pooling & Instant Restores
```

### 16.2 Cloudflare R2 Setup Guide (Android Mobile Friendly)
Cloudflare R2 offers **10 GB storage per month at $0** with **unlimited free egress bandwidth** (saving hundreds of dollars compared to AWS S3 egress charges).

1. **Step 1: Sign up on Cloudflare**
   - In Chrome on your Android phone, go to [https://dash.cloudflare.com](https://dash.cloudflare.com) and create a free account.
2. **Step 2: Create an R2 Bucket**
   - Tap the side menu (three lines), scroll to **R2**, and tap **Create Bucket**.
   - Bucket Name: `chenlla-media` (or your preferred name).
   - Location: Automatic (Default).
   - Tap **Create Bucket**.
3. **Step 3: Enable Public Access or Custom Domain**
   - Under bucket settings, tap **Settings** -> **Public Access**.
   - Tap **Connect Domain** and assign your subdomain (e.g. `media.chenlla.com` or `r2.chenlla.com`), OR enable the free `r2.dev` public development URL.
4. **Step 4: Generate S3 API Credentials**
   - In the R2 Overview menu, tap **Manage R2 API Tokens**.
   - Tap **Create API Token**.
   - Permissions: Select **Admin Read & Write**.
   - Tap **Create API Token**.
   - Note the **Access Key ID**, **Secret Access Key**, and the **Endpoint URL** (`https://<account_id>.r2.cloudflarestorage.com`).
5. **Step 5: Add Variables to Render Dashboard**
   In your Render Web Service Environment Variables:
   - `STORAGE_PROVIDER` = `s3`
   - `STORAGE_BUCKET` = `chenlla-media`
   - `STORAGE_ENDPOINT` = `https://<account_id>.r2.cloudflarestorage.com`
   - `STORAGE_CDN_DOMAIN` = `media.chenlla.com`
   - `AWS_ACCESS_KEY_ID` = *(Your R2 Access Key ID)*
   - `AWS_SECRET_ACCESS_KEY` = *(Your R2 Secret Access Key)*

### 16.3 Reversible Database Migration Plan (JSON to PostgreSQL)
CHENLLA’s backend is designed around the singleton `dbService` repository pattern (`server/db.ts`). Every controller in `server.ts` accesses data exclusively through typed methods (`dbService.getUserById`, `dbService.createVideo`, etc.).

**Reversible Strategy:**
1. **Zero-Code Frontend/API Changes**: API contracts and response structures remain identical.
2. **Dual-Mode Adapter**: When `DATABASE_URL` is set, `dbService` communicates with PostgreSQL (e.g. Neon Free Tier); when unset, it falls back seamlessly to the local atomic JSON document store.
3. **Automated Data Seed**: A migration script (`scripts/migrate_json_to_postgres.ts`) reads the latest snapshot from `data/chenlla_db.json` and inserts all records within a single transaction.
4. **Instant Rollback**: If PostgreSQL is ever paused or disconnected, unsetting `DATABASE_URL` immediately returns CHENLLA to the local atomic JSON database without data loss.

### 16.4 Exact Environment Variable Names Reference

| Variable Name | Purpose | Production Requirement |
| :--- | :--- | :--- |
| `NODE_ENV` | Sets production optimizations & security | Required (`production`) |
| `JWT_SECRET` | 256-bit signing key for authentication tokens | Required (min 32 chars) |
| `APP_URL` | Canonical origin for CORS allowlisting | Required (e.g. `https://chenlla.onrender.com`) |
| `CHENLLA_DOMAIN` | Domain for cookie scoping & CORS | Required (e.g. `onrender.com`) |
| `STORAGE_PROVIDER` | Backend storage engine (`local` or `s3`) | Optional (Default: `local`) |
| `STORAGE_BUCKET` | R2 or S3 bucket name | Required if `STORAGE_PROVIDER=s3` |
| `STORAGE_ENDPOINT` | R2 S3-compatible API endpoint | Required for Cloudflare R2 |
| `STORAGE_CDN_DOMAIN` | Public edge domain for video delivery | Optional (e.g. `media.chenlla.com`) |
| `AWS_ACCESS_KEY_ID` | R2 / S3 access credential | Required if `STORAGE_PROVIDER=s3` |
| `AWS_SECRET_ACCESS_KEY` | R2 / S3 secret credential | Required if `STORAGE_PROVIDER=s3` |
| `DATABASE_URL` | PostgreSQL connection string | Optional (Default: local JSON store) |

### 16.5 Free-Tier Quota & Overage Protection
- **Render Free**: Capped at 750 hours/month and 100 GB bandwidth. If limit is reached, service suspends until next cycle ($0 bill).
- **Cloudflare R2**: 10 GB storage free forever with $0 egress. If storage exceeds 10 GB, cost is only $0.015 per GB-month.
- **Neon PostgreSQL**: 500 MB free storage. Connection pool suspends when inactive. Never auto-bills without explicit credit card approval.

---

## 17. Step 15: YouTube-Style Video Streaming & Adaptive Bitrate (ABR) Pipeline

This section documents the production video delivery architecture implemented in **Step 15**, providing a YouTube-style streaming experience with adaptive quality switching, background queue transcoding, HTTP 206 range seeking, and cloud edge CDN optimization at **$0/month initial cost**.

### 17.1 Streaming Architecture Overview

```
 [Creator Upload] ---> [Express Multer] ---> [Safe Job Queue (server/transcoder.ts)]
                             |                                  |
                             v                                  v
                  [Raw Video File]                   [FFmpeg HLS Transcoder]
              (uploads/videos/*.mp4)                (Single Concurrency, Safe Flags)
                             |                                  |
                             | (Direct HTTP 206 Seek)           +---> 1080p.m3u8 + 1080p_%03d.ts
                             |                                  +---> 720p.m3u8  + 720p_%03d.ts
                             |                                  +---> 480p.m3u8  + 480p_%03d.ts
                             |                                  +---> 360p.m3u8  + 360p_%03d.ts
                             |                                  +---> master.m3u8
                             v                                  v
              [HTTP 206 Byte-Range API]              [HLS Delivery API & Edge CDN]
          GET /api/storage/videos/:filename      GET /api/videos/:id/hls/master.m3u8
          GET /api/videos/:id/stream             GET /api/videos/:id/hls/:file
                             \                                  /
                              v                                v
                        [CHENLLA Responsive Custom Player (VideoPlayerView.tsx)]
                        - Auto Adaptive Quality / 1080p / 720p / 480p / 360p
                        - Seekable Scrubber & Continue Watching Resume
                        - Native HLS / HTML5 Mobile & Desktop Playback
```

### 17.2 Rendition Profiles & Encoding Standards

CHENLLA implements standard HLS Multi-Bitrate (MBR) encoding profiles configured in `server/transcoder.ts`:

| Rendition | Resolution | Video Bitrate | Audio Bitrate | Target Bandwidth | Optimal Audience |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1080p** | 1920x1080 | 3200 kbps | 128 kbps | 3,400,000 bps | High-speed Wi-Fi, 4K/FHD desktop monitors |
| **720p** | 1280x720 | 1800 kbps | 128 kbps | 2,000,000 bps | Standard broadband, tablet, laptop displays |
| **480p** | 854x480 | 800 kbps | 96 kbps | 950,000 bps | 4G mobile data, battery-saving mode |
| **360p** | 640x360 | 400 kbps | 64 kbps | 500,000 bps | 3G/low-bandwidth cellular connections |

### 17.3 Video Transcoding Service & Queue Safety

To guarantee reliable operation on free-tier web hosting (e.g., Render 512 MB RAM limit):
1. **Single-Job Serial Concurrency**: The transcoding runner processes jobs sequentially (`concurrency = 1`). New uploads are enqueued without blocking the HTTP request or exceeding memory limits.
2. **Resource-Constrained FFmpeg Flags**:
   ```bash
   ffmpeg -y -i <inputPath> \
     -vf "scale=w=1280:h=720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2" \
     -c:v libx264 -b:v 1800k -maxrate 1800k -bufsize 3600k \
     -c:a aac -b:a 128k \
     -preset veryfast -threads 2 \
     -hls_time 4 -hls_playlist_type vod \
     -hls_segment_filename "uploads/videos/hls/<id>/720p_%03d.ts" \
     "uploads/videos/hls/<id>/720p.m3u8"
   ```
3. **Graceful Direct Stream Fallback**: If FFmpeg is unavailable, or if a video cannot be transcoded, the video status is marked as `direct_stream` and delivered via HTTP 206 Partial Content byte ranges so video playback never fails.
4. **Shell Injection Prevention**: Arguments are passed exclusively via `child_process.spawn` parameter arrays, never interpolated as raw shell strings.

### 17.4 HLS Endpoint Specifications & Edge Caching Rules

| Endpoint | Method | Output MIME Type | Cache Policy | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `/api/videos/:id/hls/master.m3u8` | GET | `application/vnd.apple.mpegurl` | `public, max-age=3600` | Master index specifying available variant renditions and bandwidths |
| `/api/videos/:id/hls/:file.m3u8` | GET | `application/vnd.apple.mpegurl` | `public, max-age=3600` | Rendition playlist indexing segment durations and sequence |
| `/api/videos/:id/hls/:file.ts` | GET | `video/MP2T` | `public, max-age=86400, immutable` | Static 4-second media transport segments (heavily edge-cached) |
| `/api/videos/:id/qualities` | GET | `application/json` | `no-cache` | Returns available qualities (`Auto`, `1080p`, `720p`, etc.) and HLS availability |
| `/api/videos/:id/processing-status` | GET | `application/json` | `no-cache` | Returns real-time transcoding job progress and status |

### 17.5 Stream Security & Authorization Hardening

Every stream request undergoes 4-layer validation before any bytes are transmitted:
1. **Existence Verification**: Verifies video entity exists in database and on storage volume. Non-existent videos return `404 Not Found`.
2. **Moderation Status Check**: If `moderationStatus === 'removed'`, requests from non-admin users are strictly rejected with `403 Forbidden`.
3. **Visibility & Privacy Check**: If `visibility === 'private'`, only the video owner or platform administrators are authorized; unauthorized users receive `403 Forbidden`.
4. **Path Traversal Shield**: Requested file paths are sanitized with `path.basename` and verified to reside strictly within `uploads/videos/hls/<videoId>/`. Traversal attempts (e.g. `../../etc/passwd` or `secret.key`) return `400 Bad Request` or `404 Not Found`.

### 17.6 Player & Continue Watching Integration

- **Dynamic Quality Switcher**: The player settings gear menu dynamically queries `/api/videos/:id/qualities`. Users can choose between `Auto (Adaptive)` or lock to explicit resolutions (`1080p`, `720p`, `480p`, `360p`).
- **Position Preservation**: Quality switching samples `videoRef.current.currentTime` and seamlessly restores playback position within 50ms without restarting the video.
- **Continue Watching Persistence**: Playback progress is reported periodically to `/api/user/history` and stored in the database. When reopening the video, a prominent banner invites the user to resume from their exact recorded second.

---

## 18. STEP 16: Shorts Vertical Video Experience

CHENLLA includes a dedicated YouTube Shorts-style vertical video viewing experience engineered for high-engagement mobile touchscreens and modern responsive desktops.

### 18.1 Architectural Principles
- **No Duplicate Systems**: Reuses existing `Video` schema, user identity, like engine, comments database, creator subscriber relationships, and moderation controls.
- **Mobile-First 9:16 Aspect Ratio**: High-contrast, edge-to-edge vertical framing with fluid vertical snap scrolling (`snap-y snap-mandatory`).
- **Single Active Video Playback**: An IntersectionObserver and active slide index coordinator guarantee that only the visible short is actively playing; adjacent videos (`index ± 1`) are lazily pre-buffered, and off-viewport videos are immediately paused to minimize bandwidth and memory consumption.
- **Engagement Integration**: Seamless action dock provides 1-tap Like, Dislike, Comment drawer, Share (native Web Share API with clipboard fallback), Save/Bookmark, Creator Follow toggle, and Content Moderation Reporting.
- **Deduplicated View Counting**: Views are incremented only after authentic engagement (minimum 3.5 seconds of active watch time).
- **Accessibility & Motion**: Full keyboard control (`ArrowDown`/`ArrowUp` for slide navigation, `Space` for play/pause, `M` for audio mute), and respects `prefers-reduced-motion`.
- **Zero-Budget Compliant**: Does not require external video CDN subscriptions, microservices, or proprietary hosting services. Runs efficiently on free-tier container hosting.

### 18.2 Shorts API Endpoint Matrix

| Endpoint | Method | Auth | Description |
| :--- | :---: | :---: | :--- |
| `/api/shorts` | GET | Optional | Returns paginated list of vertical shorts (`durationSec <= 60` or `aspectRatio: 9:16`), filtered by moderation status, enriched with like/save/follow states. |
| `/api/videos/:id/like` | POST | Required | Toggles user like status on the short video and returns updated counters. |
| `/api/videos/:id/comments` | GET / POST | Optional / Required | Fetches comments or posts real-time comments on the short. |
| `/api/creators/:id/follow` | POST | Required | Subscribes / follows creator directly from the shorts overlay. |
| `/api/history` | POST | Required | Records watch progress and completion in the user's personal watch history. |
