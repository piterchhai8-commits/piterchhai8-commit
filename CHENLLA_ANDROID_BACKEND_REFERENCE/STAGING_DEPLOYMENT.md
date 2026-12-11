# CHENLLA — Staging Deployment, Security & Recovery Runbook (STEP 22)

**Brand:** CHENLLA  
**Tagline:** *Watch. Create. Share.*  
**Scope:** Reproducible Single-Instance Staging Package (`DATABASE_TYPE=json`, `STORAGE_PROVIDER=local`, `PORT=3000`)

---

## 1. Deployment Configuration & Runtime Prerequisites

| Item | Specification / Command | Notes |
| :--- | :--- | :--- |
| **Node.js Engine** | `>= 20.0.0` | Verified locally on **Node `v22.23.2`** and **npm `10.9.8`** (`package.json` `engines.node`) |
| **Clean Dependency Install** | `npm ci --legacy-peer-deps --include=dev` | Reproduces exact locked tree from `package-lock.json` even when `NODE_ENV=production` is set during build (`--legacy-peer-deps` required due to `vite@8.4.1` optional `esbuild` peer constraint) |
| **TypeScript Validation** | `npm run lint` (`tsc --noEmit`) | Zero-error static verification prior to build |
| **Production Build** | `npm run build` | Runs `vite build` (`dist/`) + `esbuild server.ts --bundle --platform=node --format=cjs --packages=external --sourcemap --outfile=dist/server.cjs` |
| **Server Start** | `npm start` (`node dist/server.cjs`) | Binds `0.0.0.0:${PORT:-3000}` |
| **Liveness Probe** | `GET /api/health` | Returns `HTTP 200` with `status`, `uptime`, `databaseProvider`, `storageProvider` |
| **Readiness Probe** | `GET /api/health/ready` | Verifies database queryability and storage directory access (`HTTP 200` or `503`) |

### Graceful Shutdown & Process Restart Strategy
- **Graceful Shutdown (`server.ts`)**: Listens for `SIGTERM` and `SIGINT`, stops accepting new connections via `server.close()`, allows active requests and uploads up to **10 seconds** to drain cleanly, and exits with code `0` (or `1` on forced timeout).
- **Process Restart Policy (Single-Instance Only)**:
  - **CRITICAL CONSTRAINT**: Because `DATABASE_TYPE=json` and `STORAGE_PROVIDER=local` persist state to local disk and in-memory state (`chenlla_db.json`, `revoked_tokens.json`, `uploads/`), staging **MUST run as a single instance (`replicas = 1` / `instances = 1`)**. Never enable PM2 cluster mode or horizontal multi-pod autoscaling until PostgreSQL (`DATABASE_TYPE=postgres`) and Cloudflare R2 (`STORAGE_PROVIDER=r2`) are activated.
  - Recommended restart policy under `systemd`, Docker (`restart: unless-stopped`), or Render: automatic restart on non-zero exit with health check polling on `/api/health` (`interval: 30s`, `timeout: 5s`, `start-period: 15s`).

---

## 2. Staging Isolation & Security Controls

1. **Isolated Staging Data & Media Paths**:
   - Configure `DATA_DIR` (e.g., `/var/lib/chenlla-staging/data` or `./staging_data`) and `UPLOADS_DIR` (e.g., `/var/lib/chenlla-staging/uploads` or `./staging_uploads`).
   - This isolates `chenlla_db.json`, `revoked_tokens.json`, `backups/`, and uploaded videos/images/HLS segments so staging **never overwrites** local `data/chenlla_db.json` or deletes `uploads/`.
2. **HTTPS Behind Reverse Proxy**:
   - `app.set('trust proxy', 1)` is active in `server.ts`.
   - Terminate TLS 1.2/1.3 at Nginx, Cloudflare, or Cloud Run and forward `X-Forwarded-Proto: https` and `X-Forwarded-For`.
   - When `NODE_ENV=production` and `X-Forwarded-Proto: https` (or `req.secure`) is present, CHENLLA automatically emits `Strict-Transport-Security: max-age=31536000; includeSubDomains`.
   - Keep `proxy_buffering off;` and `client_max_body_size 500M;` in Nginx so HTTP `206 Partial Content` seeking and large video uploads work reliably.
3. **Active Security Protections**:
   - **Admin Routes (`/api/admin/*`)**: Strictly guarded by `requireAuth` + `requireAdmin`.
   - **Authentication & Revocation**: `bcrypt` password hashing, `JWT_SECRET` length/placeholder enforcement (`>= 32` chars in `NODE_ENV=production`), `data/revoked_tokens.json` SHA-256 token revocation on `/api/auth/logout`, and non-disclosing password reset flow.
   - **Rate Limiting**: `authRateLimiter` (30 req/min/IP) and `searchRateLimiter` (120 req/min/IP) active.
   - **Upload Hardening**: Extension + MIME + 64-byte magic-byte signature validation (`validateAndCleanUpload`) with automatic cleanup of rejected temporary files.

---

## 3. Required Staging Environment Variable NAMES

Configure these variable **NAMES** in your staging environment or secret manager (never commit secret values):

### Required in Staging (`NODE_ENV=production`)
- `NODE_ENV` (`production`)
- `PORT` (`3000`)
- `DATABASE_TYPE` (`json`)
- `STORAGE_PROVIDER` (`local`)
- `DATA_DIR` (isolated path, e.g., `./staging_data`)
- `UPLOADS_DIR` (isolated path, e.g., `./staging_uploads`)
- `JWT_SECRET` (cryptographically random 32+ character secret; must not use placeholders)
- `APP_URL` (canonical HTTPS origin URL, e.g., `https://staging.chenlla.com`)
- `CHENLLA_DOMAIN` (canonical domain for CORS matching, e.g., `staging.chenlla.com`)

### Optional / Future Infrastructure Variable Names
- `LOG_LEVEL` (`info`)
- `RATE_LIMITER_PROVIDER` (`memory`)
- `FFMPEG_PATH`
- `DATABASE_URL`, `PG_SSL_CA`, `PG_SSL_ALLOW_SELFSIGNED` (inactive while `DATABASE_TYPE=json`)
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` (inactive while `STORAGE_PROVIDER=local`)
- `REDIS_URL` (inactive while `RATE_LIMITER_PROVIDER=memory`)
- `GEMINI_API_KEY` (server-side only if AI features are enabled)

---

## 4. Transitive & Direct Dependency Security Advisory Review

`npm audit` against the locked `package-lock.json` reports **5 advisories (1 moderate, 4 high, 0 critical)**. Per Step 22 rules, packages were **not** upgraded automatically so the verified lockfile remains intact.

| Package | Locked Version | Dependency Type | Advisory ID(s) & Severity | Affected Range | Exposure Assessment on CHENLLA | Safe Upgrade Path |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`body-parser`** | `1.20.8` | Transitive (`express@4.21.2`) | `GHSA-27r3-jxmh-p828` (**High**, DoS via trailing bytes after compressed body) | `<1.20.9` | Reached only if compressed request bodies are sent to Express `json()`/`urlencoded()` (`limit: '10mb'`). | Patch bump to `body-parser@^1.20.9` (or `express@4.22+`) via targeted lockfile update and full regression test. |
| **`multer`** | `2.4.0` | Direct (`package.json`) | `GHSA-q7qp-rjg7-q26m` (**High**, DoS via pending async `fileFilter` after request teardown) | `>=2.0.0 <2.5.0` | Synchronous `fileFilter` is used in `server/storage.ts` (never async callbacks), substantially mitigating trigger conditions; upload routes also require `requireAuth` + `requireCreator`. | Minor bump `multer@^2.5.0` (`npm install multer@^2.5.0 --legacy-peer-deps`) followed by upload & streaming test suite. |
| **`qs`** | `6.16.0` | Transitive (`express@4.21.2`) | `GHSA-6pq8-jhm2-2vcw` (**Moderate**, `qs.stringify` comma arrayFormat uncaught TypeError) | `>=6.7.0 <=6.16.0` | Affects `qs.stringify` with `arrayFormat: 'comma'`; CHENLLA server uses Express query parsing (`qs.parse`), not `stringify` with comma arrays. | Patch bump `qs@>6.16.0` when `express` updates or via controlled `overrides`. |
| **`source-map-js`** | `1.2.1` | Transitive (`tailwindcss` / PostCSS tooling) | `GHSA-68fv-2mgg-jv7q` (**High**, DoS via indexed source-map section offsets) | `>=1.0.0 <1.2.2` | **Build-time only** (`tailwindcss` CSS build). Never processes untrusted runtime user input in production. | Patch bump `source-map-js@^1.2.2` during build-tooling maintenance window. |
| **`vite`** | `8.3.0` | Direct (`package.json`, dev/build) | `GHSA-698v-4r3x-3vcv`, `GHSA-r825-w8mm-5pxw`, `GHSA-587h-7wmj-h5pm`, `GHSA-9jrq-w75r-8gcw`, `GHSA-rq7h-c2jc-7f22`, `GHSA-vfpm-58rq-9qcg` (**High** aggregate) | `8.3.0 - 8.3.2` | **Development server & static bundler only**. In staging/production (`NODE_ENV=production`), Express serves pre-built static files from `dist/` and **never** starts Vite dev middleware (`server.ts:2663`). | Upgrade `vite@>=8.3.3` (or latest patched 8.x) alongside `@vitejs/plugin-react` compatibility check before running dev server on untrusted networks. |

---

## 5. Staging Backup & Disaster Recovery Procedures

> **Golden Rule**: Always back up **both** `$DATA_DIR` and `$UPLOADS_DIR` together so database video references and media files stay synchronized.

### 5.1 Pre-Deployment Backup (Database + Uploaded Media)
1. **Trigger Database Snapshot** (via Admin API or filesystem copy while idle):
   ```bash
   curl -fsS -X POST https://staging.chenlla.com/api/admin/backups \
     -H "Authorization: Bearer <ADMIN_JWT_TOKEN>"
   ```
   Snapshots are written atomically to `$DATA_DIR/backups/chenlla_backup_<timestamp>.json` (last 10 retained automatically).
2. **Create Off-Box Staging Archive (DB + Revocations + Media)**:
   ```bash
   STAMP=$(date -u +%Y%m%dT%H%M%SZ)
   mkdir -p /var/backups/chenlla-staging
   tar -czf "/var/backups/chenlla-staging/chenlla-staging-${STAMP}.tar.gz" \
     -C "$(dirname "$DATA_DIR")" "$(basename "$DATA_DIR")" \
     -C "$(dirname "$UPLOADS_DIR")" "$(basename "$UPLOADS_DIR")"
   ```

### 5.2 Restoring Staging Data & Media From Backup
1. **Option A — Database-Only Snapshot Restore (Live Server)**:
   ```bash
   # List available snapshots
   curl -fsS https://staging.chenlla.com/api/admin/backups \
     -H "Authorization: Bearer <ADMIN_JWT_TOKEN>"

   # Restore specific snapshot
   curl -fsS -X POST https://staging.chenlla.com/api/admin/backups/restore \
     -H "Authorization: Bearer <ADMIN_JWT_TOKEN>" \
     -H "Content-Type: application/json" \
     -d '{"filename": "chenlla_backup_<timestamp>.json"}'
   ```
2. **Option B — Full Staging Filesystem Restore (DB + Media)**:
   - Stop the staging Node.js process (`systemctl stop chenlla-staging` or `kill -SIGTERM <pid>`).
   - Move corrupted directories aside (`mv "$DATA_DIR" "${DATA_DIR}.broken.${STAMP}"`).
   - Extract the verified archive (`tar -xzf "/var/backups/chenlla-staging/chenlla-staging-${STAMP}.tar.gz" -C /var/lib/chenlla-staging`).
   - Start the staging process (`npm start`).

### 5.3 Post-Restore & Unsuccessful Deployment Recovery Checklist
1. Check `GET /api/health` (`HTTP 200`, `"status":"ok"`) and `GET /api/health/ready` (`HTTP 200`, `"status":"ready"`).
2. Verify admin integrity audit via `POST /api/admin/repair` (or inspect startup log `Startup integrity audit completed`).
3. Confirm restored counts (`users`, `videos`, `playlists`, `followers`/BONDS) and spot-check a video stream (`Range: bytes=0-1023` -> `HTTP 206`).
4. **Recovering From a Failed Deployment**:
   - Stop the failed release process.
   - Check out / redeploy the previous known-good release artifact (`dist/` + `package-lock.json`).
   - Restore `$DATA_DIR` and `$UPLOADS_DIR` from the pre-deploy archive created in Section 5.1 if schema/data was touched.
   - Re-run `npm ci --legacy-peer-deps --include=dev && npm run build && npm start` and verify `/api/health/ready`.
