# CHENLLA — Final Backend Inspection Report

**Inspection Scope:** Read-only audit of existing CHENLLA Web repository (`server.ts`, `server/*`, `src/types.ts`, `src/services/api.ts`, `src/components/AuthModal.tsx`, `src/i18n/index.tsx`, `package.json`, `.env.example`, `DEPLOYMENT.md`, `STAGING_DEPLOYMENT.md`).  
**Preservation Guarantee:** **Zero** pre-existing project files, databases, or uploaded media were modified, refactored, or deleted.

---

## 1. Verification Status Matrix

| Subsystem / Feature | Status | Verified Inspection Evidence |
|---|---|---|
| **Core Express API & Vite Single-Origin Host** | **VERIFIED** | `server.ts` serves `/api/*`, `/uploads/thumbnails`, `/uploads/images`, and Vite dev middleware / `dist/` SPA on `0.0.0.0:${PORT:-3000}`. |
| **CORS & Native Android Client Compatibility** | **VERIFIED** | `server.ts:68-87` checks `req.headers.origin` allowlist in production; origin-less native HTTP clients (OkHttp/Retrofit/Media3) pass through without CORS blocking, and HLS endpoints send `Access-Control-Allow-Origin: *`. |
| **JWT Authentication & Logout Revocation** | **VERIFIED** | `server/auth.ts` signs HS256 30-day JWTs (`{ id, email, role, handle, jti }`), checks `Bearer` tokens, enforces revocation via SHA-256 hashes in `$DATA_DIR/revoked_tokens.json`, and guards `user`/`creator`/`admin` roles. |
| **Refresh Token / Cookie Session / Social OAuth** | **NOT IMPLEMENTED** | Only 30-day Bearer JWT via email/password login/register exists; re-authentication required upon expiration or logout. |
| **Password Reset Email Delivery** | **PARTIALLY VERIFIED** | `POST /api/auth/forgot-password` & `POST /api/auth/reset-password` implement hashed 30-minute single-use tokens without token disclosure, **but** `server/emailService.ts` only uses `LocalDevEmailProvider` (in-memory outbox; no external SMTP/SendGrid/Resend transport). |
| **JSON Database Persistence & Integrity Repair** | **VERIFIED** | `server/db.ts` manages all 12 collections in `$DATA_DIR/chenlla_db.json` with atomic write-rename, startup integrity repair, and admin backup/restore endpoints. |
| **PostgreSQL Dual-Mode (`DATABASE_TYPE=postgres`)** | **PARTIALLY VERIFIED** | `server/database/schema.sql` & `postgres.ts` define all 12 relational tables, **but** several `dbService` methods in `db.ts` (`getChannel`, `getShorts`, `searchVideos`, `getExploreData`, `toggleSaveVideo`, watch-later/liked getters, admin queues) still read/write in-memory JSON arrays synchronously, and many `server.ts` routes do not `await` `dbService` calls. Keep `DATABASE_TYPE=json` unless completed. |
| **Media Uploads & Magic-Byte Security** | **PARTIALLY VERIFIED** | `POST /api/videos/upload` (`500 MB`), thumbnail, creator avatar (`5 MB`), and creator banner (`10 MB`) verify extension, MIME type, and 64-byte magic headers. **Gaps:** (1) `POST /api/user/upload-avatar` omits `validateAndCleanUpload`; (2) `POST /api/videos/upload` ignores `isShort`/`aspectRatio`/`duration` from `req.body` and hardcodes `04:15` (`255s`). |
| **HTTP 206 Byte-Range Video Streaming** | **VERIFIED** | `GET /api/videos/:id/stream` and `GET /api/storage/videos/:filename` support `200`, `206 Partial Content` (`bytes=a-b`, `a-`, `-suffix`), `416`, path-traversal guards, moderation removal checks, and private ownership checks. |
| **FFmpeg HLS Adaptive Bitrate Pipeline** | **VERIFIED** | `server/transcoder.ts` transcodes `1080p/720p/480p/360p` VOD HLS with synthetic fallback for tiny test buffers and `direct_stream` graceful fallback on failure; served via `/api/videos/:id/hls/*`. |
| **Cloudflare R2 Storage Provider** | **VERIFIED** | `server/storageProvider.ts` implements S3-compatible R2 upload, HLS directory upload, signed/range streaming, and private video URL protection. |
| **Rate Limiting (`MemoryRateLimiter` / Redis)** | **PARTIALLY VERIFIED** | `authRateLimiter` (30/min) and `searchRateLimiter` (120/min) work cleanly in memory (`X-RateLimit-*`, `429`). `RedisRateLimiter` is a stub delegating back to `MemoryRateLimiter`. |
| **PULSE (Shorts Feed)** | **VERIFIED** | Served by `GET /api/shorts` and `GET /api/channels/:handle/shorts` (and `GET /api/videos?isShort=true`). Tag `'short'`/`'shorts'` recommended on uploads due to upload body gap noted above. |
| **BOND (Follow) & TRIBE (Subscribe)** | **VERIFIED** | Served by `POST /api/creators/:id/follow`, `POST /api/channels/:handle/subscribe`, `POST /api/creators/:id/subscribe`, `GET /api/me/subscriptions`, and `GET /api/creator/subscribers`, backed by `followers`. |
| **CIRCLE (Community Feed / Circles)** | **NOT IMPLEMENTED** | Exists strictly as i18n UI labels in `src/i18n/index.tsx`; zero backend endpoints or database schema. |
| **ALLY (Creator Support / Monetization)** | **NOT IMPLEMENTED** | Exists strictly as i18n UI labels in `src/i18n/index.tsx`; zero backend endpoints, payments, or database schema. |
| **Dislike Endpoint** | **NOT IMPLEMENTED** | `dislikes` field exists on `Video` model & SQL schema, but no `POST /api/videos/:id/dislike` route exists in `server.ts`. |
| **Push Notifications / Real-Time Sockets** | **NOT IMPLEMENTED** | Notifications are REST pull-only (`GET /api/notifications`, `PATCH .../read`, `POST .../read-all`). |
| **Conventional MVC Folders (`routes/`, `controllers/`, `AuthContext`)** | **NOT FOUND** | Consolidated inside `server.ts`, `server/*`, `src/App.tsx`, and `src/services/api.ts`. |

---

## 2. Security & Reliability Findings for Backend Owners

1. **Seeded Admin Password Reset on Boot (`server/db.ts:886-898`):** In `json` mode, `initDB()` unconditionally resets `usr_admin` (`admin@chenlla.com`) to a seeded development password hash if `chenlla_db.json` exists. Change or gate this before any long-lived live admin account relies on a custom password.
2. **Dev JWT Secret Mismatch (`server/auth.ts:21` vs `server/config.ts:32`):** Non-production fallback secret strings differ between `auth.ts` and `config.ts`. Both validate `process.env.JWT_SECRET` (`>= 32` chars) consistently in `NODE_ENV=production`.
3. **Standard User Avatar Magic-Byte Validation (`server.ts:379-401`):** `POST /api/user/upload-avatar` enforces Multer extension/MIME + 5 MB size check, but unlike `POST /api/creator/upload-avatar`, it does not call `validateAndCleanUpload(req.file, 'avatar')`.
4. **Forgot Password Email Delivery (`server/emailService.ts`):** Register a real transactional email provider (`SMTP` / `SendGrid` / `Resend`) if native Android users need self-service password reset on staging/production.

---

## 3. Android Integration Blockers & Actionable Recommendations

| Area | Impact on Android App | Recommended Action |
|---|---|---|
| **CIRCLE & ALLY UI** | No backend APIs exist | Hide or mark as local-only/coming soon in Android UI; do **not** invent endpoints. |
| **PULSE Upload Tagging** | `POST /api/videos/upload` ignores `isShort`/`aspectRatio` | Send `"short"` inside `tags` when uploading vertical PULSE clips (or extend `server.ts` separately in a backend change task). |
| **Private Video Playback** | Private `/stream` and `/hls/*` return `403` without JWT | Share OkHttp `Authorization: Bearer <token>` interceptor with Media3 `DefaultHttpDataSource.Factory`. |
| **Render Cold Starts** | First request after sleep can take 30–55s | Set `readTimeout` to `60s` for API calls and `10m` write timeout for multipart video uploads; show friendly loading state. |
| **Token Expiration** | No refresh token endpoint | Intercept HTTP `401`, clear `EncryptedSharedPreferences`, and route to login. |
