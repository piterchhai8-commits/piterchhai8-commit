# CHENLLA — Missing Files, Layers & Unimplemented Features Audit

This document reports files, architectural layers, and features that are **MISSING**, **NOT FOUND**, or **NOT IMPLEMENTED** in the inspected CHENLLA codebase so the Android integration team does not assume endpoints or workflows that do not exist.

---

## 1. Structural & Code Organization Differences

| Expected Conventional File / Folder | Actual Status | Verified Location in Existing Repo |
|---|---|---|
| `backend/routes/*.ts` | **NOT FOUND** | All 85+ Express routes are defined inline in `server.ts` (lines 144–2635). |
| `backend/controllers/*.ts` | **NOT FOUND** | Request validation and response formatting live inside route handlers in `server.ts`. |
| `backend/middleware/*.ts` | **NOT FOUND** | Auth/RBAC middleware is in `server/auth.ts`; CORS and rate limiters are in `server.ts` & `server/rateLimiterProvider.ts`; Multer upload middleware is in `server/storage.ts`. |
| `backend/services/*.ts` | **NOT FOUND** | Domain logic resides in `server/db.ts`, `server/storageProvider.ts`, `server/transcoder.ts`, and `server/emailService.ts`. |
| `prisma/schema.prisma` or `drizzle/` | **NOT FOUND** | Persistence uses `server/db.ts` (`chenlla_db.json`) and raw `pg` queries with `server/database/schema.sql` + `server/database/postgres.ts`. |
| `src/context/AuthContext.tsx` | **MISSING** | No React Context provider exists; auth state is managed in `src/App.tsx` backed by `tokenStorage` in `src/services/api.ts`. |
| Vite `server.proxy` config | **MISSING** | `vite.config.ts` has no proxy block because `server.ts` runs Vite in `middlewareMode: true` on the same port (`3000`). |
| OpenAPI / Swagger spec (`openapi.yaml` / `/api-docs`) | **NOT FOUND** | No generated API specification exists in the repository; `API_DOCUMENTATION.md` in this export was compiled directly from `server.ts`. |

---

## 2. Unimplemented Backend Features (Do Not Fabricate on Android)

| Feature / Concept | Status | Verified Inspection Evidence |
|---|---|---|
| **CIRCLE** (community feed, circle posts, circle groups) | **NOT IMPLEMENTED** | Appears **only** as UI copy in `src/i18n/index.tsx` (e.g., `"CHENLLA CIRCLE"`, `myCircle`, `circleMembers`, `circleCommunity`). Zero routes, DB collections, or SQL tables exist for `CIRCLE`. |
| **ALLY** (supporter tiers, badges, subscriptions, payments) | **NOT IMPLEMENTED** | Appears **only** as UI copy in `src/i18n/index.tsx` (`becomeAlly`, `allyCommunity`, `allyBadge`, `creatorAlly`). Zero payment, Stripe, billing, badge, or membership APIs or DB columns exist. |
| **Refresh Token Endpoint (`POST /api/auth/refresh`)** | **NOT IMPLEMENTED** | Authentication issues a single 30-day JWT on login/register (`server/auth.ts:52`). When expired or revoked, the client must re-authenticate. |
| **External Social OAuth (Google / Apple / Facebook Sign-In)** | **NOT IMPLEMENTED** | Only email/password login & registration exist (`server.ts:203-266`). |
| **Production Transactional Email Delivery (SMTP / SendGrid / Resend)** | **NOT IMPLEMENTED** | `server/emailService.ts` only instantiates `LocalDevEmailProvider` (bounded in-memory array of 50 messages). `POST /api/auth/forgot-password` generates a 30-minute reset token and calls `emailService.sendPasswordResetEmail()`, which stores the email in memory rather than sending an external email. Also, `emailService.isConfigured()` returns `false`. |
| **Dislike Video Endpoint (`POST /api/videos/:id/dislike`)** | **NOT IMPLEMENTED** | `Video` in `src/types.ts` and `videos` in `schema.sql` contain `dislikes` and `isDisliked`, and `postgres.ts` exists, but **no Express route** handles dislikes in `server.ts`. |
| **Redis Distributed Rate Limiting** | **NOT IMPLEMENTED (Stub)** | `RedisRateLimiter` (`server/rateLimiterProvider.ts:93-116`) logs `REDIS_URL` if set and delegates everything back to `MemoryRateLimiter`. No Redis client package (`redis` / `ioredis`) is in `package.json`. |
| **Dedicated Cloud S3 / GCS SDK Integration** | **NOT IMPLEMENTED (Local Fallback)** | `CloudObjectStorageProvider` (`server/storageProvider.ts:573`) delegates to `R2StorageProvider` only if `R2_*` credentials exist; otherwise it falls back to `LocalStorageProvider`. |
| **Upload Flag Support for `isShort`, `aspectRatio`, `duration`, `scheduledPublishAt`** | **NOT IMPLEMENTED in Upload Route** | `POST /api/videos/upload` (`server.ts:809-899`) reads `title, description, category, tags, visibility, presetThumbnail, status, isDraft` from `req.body`, but **ignores** `isShort`, `aspectRatio`, `duration`, and `scheduledPublishAt`, and hardcodes `duration: '04:15'`, `durationSec: 255`. |
| **Server-Side Push Notifications (FCM / APNs / WebSockets)** | **NOT IMPLEMENTED** | Notifications are pull-only via `GET /api/notifications`, `PATCH /api/notifications/:id/read`, and `POST /api/notifications/read-all`. No WebSocket, SSE, or FCM integration exists. |

---

## 3. Existing Feature Name Mapping (Terminology vs Real API)

The CHENLLA UI localizes standard video platform concepts using CHENLLA community branding (`src/i18n/index.tsx`):

| UI Terminology | Real Backend Implementation | Status |
|---|---|---|
| **PULSE** | Vertical/short video feed via `GET /api/shorts` and `GET /api/channels/:handle/shorts` (filtered by `isShort`, `aspectRatio === '9:16'`, `'short'/'shorts'` tag, or `durationSec <= 90`, padded with public videos if `< 4` candidates). | **VERIFIED** |
| **BOND** | Creator follow toggle via `POST /api/creators/:id/follow`, stored in `followers` collection / SQL table. | **VERIFIED** |
| **TRIBE** | Channel subscription aliases (`POST /api/channels/:handle/subscribe`, `POST /api/creators/:id/subscribe`, `GET /api/me/subscriptions`, `GET /api/creator/subscribers`) backed by the same `followers` relation as **BOND**. | **VERIFIED** |
| **CIRCLE** | UI copy only (no backend implementation). | **NOT IMPLEMENTED** |
| **ALLY** | UI copy only (no backend implementation). | **NOT IMPLEMENTED** |
