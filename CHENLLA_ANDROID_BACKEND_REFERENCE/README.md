# CHENLLA — Android Backend Reference Package

**Brand:** CHENLLA — *Watch. Create. Share.*  
**Platform Role:** Complete read-only backend export and API integration specification for the native CHENLLA Android application.

---

## 1. Architecture Overview

CHENLLA is a single-server monolithic **Node.js (>= 20.0.0) + Express 4 + TypeScript** backend (`server.ts`) paired with modular subsystems under `server/`. In development, Express mounts Vite (`vite.config.ts`) via `createViteServer({ server: { middlewareMode: true } })`; in production, `npm run build` bundles the Vite React frontend into `dist/` and `esbuild` compiles `server.ts` into `dist/server.cjs` (`npm start` runs `node dist/server.cjs`).

Because both the React SPA and the REST/streaming API live on the same Express HTTP server (`0.0.0.0:${PORT:-3000}`), native Android clients communicate directly with the same `/api/*` and `/uploads/*` routes served by Express.

### Key Architectural Facts
- **Runtime:** Node.js `>= 20.0.0`, ESM TypeScript source (`"type": "module"`), compiled to CommonJS (`dist/server.cjs`) via `esbuild 0.25.12`.
- **Web Framework:** Express `^4.21.2` (`express.json({ limit: '10mb' })`, `express.urlencoded({ extended: true, limit: '10mb' })`).
- **Authentication:** Stateless HS256 JWT (`jsonwebtoken ^9.0.3`, 30-day TTL) transmitted exclusively via `Authorization: Bearer <token>`, plus a SHA-256 token revocation store (`$DATA_DIR/revoked_tokens.json`). Passwords are hashed with `bcryptjs ^3.0.3`.
- **Database Dual-Mode (`DATABASE_TYPE`):**
  - `json` *(active default / verified staging mode)*: Atomic JSON file persistence at `$DATA_DIR/chenlla_db.json` with automatic snapshot backups.
  - `postgres`: Relational schema in `server/database/schema.sql` accessed via `pg ^8.23.1` (`server/database/postgres.ts`). *(See `DATABASE_SCHEMA.md` and `FINAL_INSPECTION_REPORT.md` for partial async sync caveats.)*
- **Storage Dual-Mode (`STORAGE_PROVIDER`):**
  - `local` *(active default / verified staging mode)*: Files stored under `$UPLOADS_DIR/{videos,videos/hls,thumbnails,images}`.
  - `r2`: Cloudflare R2 via `@aws-sdk/client-s3` (S3-compatible endpoint).
- **Media Processing & Streaming:**
  - Multipart uploads via `multer ^2.5.0` with extension, MIME type, and 64-byte magic-byte signature validation (`server/storage.ts`).
  - HTTP `206 Partial Content` byte-range streaming (`GET /api/videos/:id/stream` and `GET /api/storage/videos/:filename`).
  - Asynchronous HLS adaptive bitrate (ABR) transcoding queue (`1080p`, `720p`, `480p`, `360p`) via FFmpeg (`server/transcoder.ts`), served at `/api/videos/:id/hls/master.m3u8` and `/api/videos/:id/hls/:file`.
- **Supported UI Languages (Web Client):** English (`en`), Khmer (`km`), Chinese (`zh`), French (`fr`) — stored optionally in `user.preferences.preferredLanguage`.

---

## 2. Exported Folder Structure

```text
CHENLLA_ANDROID_BACKEND_REFERENCE/
├── README.md                        # Architecture overview & package index
├── MISSING_FILES.md                 # Exact inventory of absent/unimplemented layers & features
├── API_DOCUMENTATION.md             # Complete verified REST & streaming endpoint reference
├── AUTHENTICATION_FLOW.md           # JWT, revocation, RBAC, password reset & Android storage guide
├── DATABASE_SCHEMA.md               # All 12 JSON collections & PostgreSQL tables/indexes
├── MEDIA_UPLOAD_DOCUMENTATION.md    # Multer limits, magic bytes, R2, FFmpeg HLS & HTTP 206 streaming
├── ANDROID_INTEGRATION_GUIDE.md     # Retrofit, OkHttp, ExoPlayer/Media3 & error handling guide
├── FINAL_INSPECTION_REPORT.md       # Audited verification matrix & known caveats
├── package.json                     # Verified dependencies & scripts
├── .env.example                     # Sanitized environment template (no secrets)
├── DEPLOYMENT.md                    # Existing platform deployment guide
├── STAGING_DEPLOYMENT.md            # Existing Render staging runbook
├── backend/
│   ├── server.ts                    # Express bootstrap, CORS, rate limiters, static mounts, all API routes
│   └── server/
│       ├── auth.ts                  # JWT generation/verification, revocation store, RBAC middleware
│       ├── config.ts                # Environment validator & defaults
│       ├── db.ts                    # JSON/Postgres dual-mode dbService, seed data, integrity & backups
│       ├── emailService.ts          # EmailProvider abstraction (LocalDevEmailProvider only)
│       ├── logger.ts                # Structured logger
│       ├── rateLimiterProvider.ts   # MemoryRateLimiter & RedisRateLimiter stub
│       ├── storage.ts               # Multer config, 64-byte magic-byte check, HTTP 206 streamer
│       ├── storageProvider.ts       # LocalStorageProvider, R2StorageProvider, CloudObjectStorageProvider
│       ├── transcoder.ts            # FFmpeg HLS ABR queue + synthetic fallback
│       └── database/
│           ├── postgres.ts          # PostgreSQL adapter implementation
│           └── schema.sql           # PostgreSQL DDL (12 tables + indexes)
└── frontend-reference/
    ├── vite.config.ts               # Vite configuration (no proxy; Express middlewareMode)
    ├── tsconfig.json                # TypeScript config
    └── src/
        ├── types.ts                 # Shared TypeScript interfaces used by API & UI
        ├── config/brand.ts          # CHENLLA brand constants & localization keys
        ├── services/api.ts          # Verified Web API client & tokenStorage reference
        └── components/AuthModal.tsx # Web auth modal reference (login/register/reset flows)
```

---

## 3. Environment Variables Reference

All runtime variables inspected across `.env.example`, `server/config.ts`, `server/auth.ts`, `server/db.ts`, `server/storage.ts`, and `server/transcoder.ts` (zero secret values exported):

| Variable | Default | Notes |
|---|---|---|
| `NODE_ENV` | `development` | `'development' \| 'production' \| 'test'`. Strict validation enforced in `production`. |
| `PORT` | `3000` | HTTP port bound on `0.0.0.0`. Overridden if `--port` / `-p` CLI arg or `DEFAULT_APP_PORT` applies. |
| `LOG_LEVEL` | `info` | `'debug' \| 'info' \| 'warn' \| 'error'`. |
| `JWT_SECRET` | Dev fallback in non-prod | **Required in production** (`>= 32` chars, non-placeholder). |
| `APP_URL` | `http://localhost:3000` | Allowed CORS origin & password reset link base URL. |
| `CHENLLA_DOMAIN` | `chenlla.com` | Subdomain/domain substring allowed in production CORS checks. |
| `DATABASE_TYPE` | `json` | `'json' \| 'postgres'`. |
| `DATABASE_URL` | — | Required only when `DATABASE_TYPE=postgres`. |
| `DATA_DIR` | `./data` | Directory holding `chenlla_db.json`, `revoked_tokens.json`, and `backups/`. |
| `STORAGE_PROVIDER` | `local` | `'local' \| 'r2' \| 's3' \| 'gcs'`. |
| `UPLOADS_DIR` | `./uploads` | Root directory for `videos/`, `videos/hls/`, `thumbnails/`, `images/`. |
| `FFMPEG_PATH` | `/usr/bin/ffmpeg` (or `ffmpeg`) | FFmpeg binary path for HLS transcoding. |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` | — | Required when `STORAGE_PROVIDER=r2` (`AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `STORAGE_BUCKET` / `STORAGE_CDN_DOMAIN` / `STORAGE_ENDPOINT` aliases supported). |
| `RATE_LIMITER_PROVIDER` | `memory` | `'memory' \| 'redis'`. |
| `REDIS_URL` | — | Logged by `RedisRateLimiter`, which currently falls back to `MemoryRateLimiter`. |
| `GEMINI_API_KEY` | — | Optional in `config.ts`; not used by active backend Express routes. |

---

## 4. Security & Data Exclusion Guarantee

This export strictly excludes:
- `.env` or any environment files containing real keys/secrets
- `data/` (`chenlla_db.json`, `revoked_tokens.json`, `backups/`)
- `uploads/` (user-uploaded videos, thumbnails, images, HLS segments)
- `node_modules/` and `dist/`
