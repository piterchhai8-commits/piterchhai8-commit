# CHENLLA — Verified REST & Streaming API Documentation

**Source of Truth:** `server.ts` (all routes verified lines 144–2635)  
**Default Local Base URL:** `http://localhost:3000` (Android Emulator: `http://10.0.2.2:3000`)  
**Request Body Limits:** JSON & URL-encoded `10 MB`; Multipart video upload `500 MB`; Banner `10 MB`; Avatar `5 MB` (verified in route).  
**Standard Error Payload:** `{ "error": "<message>" }` (suspended accounts also return `{ "error": "...", "suspended": true, "reason": "..." }` with HTTP `403`).

---

## Global Middleware & Headers
- **Auth Header:** `Authorization: Bearer <jwt>`
  - `requireAuth`: Missing/malformed/revoked/expired token or missing user → `401`. Suspended non-admin user → `403`.
  - `optionalAuth`: Attaches `req.user` if valid non-revoked token & active/admin user; otherwise proceeds unauthenticated.
  - `requireCreator`: Requires `role === 'creator' || role === 'admin'`; otherwise `403 { "error": "Creator account required" }`.
  - `requireAdmin`: Requires `role === 'admin'`; otherwise `403 { "error": "Admin privileges required" }`.
- **Rate Limit Headers:** `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` (epoch seconds). Exceeding limit returns `429 { "error": "..." }`.
  - `authRateLimiter`: `30` requests / `60s` per IP + route path.
  - `searchRateLimiter`: `120` requests / `60s` per IP + route path.

---

## 1. Health Checks

### `GET /api/health`
- **Auth:** Public
- **200 OK:**
```json
{
  "status": "ok",
  "platform": "CHENLLA Video Sharing Engine",
  "uptime": 124,
  "databaseProvider": "json",
  "storageProvider": "local",
  "timestamp": "2026-12-07T00:00:00.000Z"
}
```

### `GET /api/health/ready`
- **Auth:** Public
- **200 OK / 503 Service Unavailable:**
```json
{
  "status": "ready",
  "checks": { "database": "ok", "storage": "ok" },
  "databaseProvider": "json",
  "storageProvider": "local",
  "timestamp": "2026-12-07T00:00:00.000Z"
}
```

---

## 2. Authentication & User Account

### `POST /api/auth/register` *(authRateLimiter)*
- **Auth:** Public
- **Body (JSON):**
```json
{
  "name": "string (required)",
  "email": "string (required, valid email)",
  "password": "string (required, min 6 chars)",
  "handle": "string (optional)",
  "role": "'user' | 'creator' (optional, defaults to 'user'; 'admin' ignored)"
}
```
- **201 Created:** `{ "user": UserProfile, "token": "<jwt>" }`
- **Errors:** `400` invalid/missing fields or duplicate email; `429` rate limit; `500` server error.

### `POST /api/auth/login` *(authRateLimiter)*
- **Auth:** Public
- **Body (JSON):** `{ "email": "string", "password": "string" }`
- **200 OK:** `{ "user": UserProfile, "token": "<jwt>" }`
- **Errors:** `400` missing fields; `401` invalid credentials; `429` rate limit. *(Note: Login itself does not block suspended accounts from receiving a token; subsequent `requireAuth` calls return `403`.)*

### `POST /api/auth/logout`
- **Auth:** Optional Bearer token
- **Behavior:** Hashes Bearer token (SHA-256) and writes it to `revoked_tokens.json`.
- **200 OK:** `{ "success": true, "message": "Logged out successfully" }`

### `POST /api/auth/forgot-password` *(authRateLimiter)*
- **Auth:** Public
- **Body (JSON):** `{ "email": "string" }`
- **200 OK:** `{ "success": true, "message": "If an account exists, a reset link has been dispatched." }`
- **Note:** Never returns `resetToken` in API response. External SMTP is not configured (token only goes to `LocalDevEmailProvider` in-memory outbox).

### `POST /api/auth/reset-password`
- **Auth:** Public
- **Body (JSON):** `{ "token": "string", "newPassword": "string (min 6 chars)" }`
- **200 OK:** `{ "success": true, "message": "Password updated successfully. You can now login." }`
- **Errors:** `400` invalid/expired token or weak password; `404` user not found.

### `GET /api/auth/me`
- **Auth:** `requireAuth`
- **200 OK:** `{ "user": UserProfile }`

### `PUT /api/auth/profile`
- **Auth:** `requireAuth`
- **Body (JSON, all optional):** `{ "name": "string (max 50)", "bio": "string (max 500)", "avatar": "string", "coverImage": "string", "handle": "string (^[a-z0-9_]{3,30}$, non-reserved, unique)", "preferences": UserPreferences }`
- **200 OK:** `{ "user": UserProfile }`
- **Errors:** `400` invalid/reserved/taken handle; `404` user not found.

### `POST /api/user/upload-avatar`
- **Auth:** `requireAuth`
- **Content-Type:** `multipart/form-data`
- **Field:** `avatar` (`.jpg`, `.jpeg`, `.png`, `.webp`; max `5 MB` enforced in route)
- **200 OK:** `{ "success": true, "url": "/uploads/images/<file>", "user": UserProfile, "message": "Avatar updated successfully" }`

### `PUT /api/user/preferences`
- **Auth:** `requireAuth`
- **Body (JSON):** `UserPreferences` (`preferredLanguage`: `'en'|'km'|'zh'|'fr'`, `themePreference`: `'light'|'dark'|'system'`, `historyPaused`, `historyVisibility`, `likedVideosVisibility`, `savedVideosVisibility`, `profileVisibility`)
- **200 OK:** `{ "success": true, "preferences": UserPreferences }`

### `GET /api/user/profile/:handleOrId`
- **Auth:** `optionalAuth`
- **200 OK:** `{ "profile": PublicUserProfile }` (respects user privacy settings unless requester is owner). `404` if not found.

### `GET /api/user/export-data`
- **Auth:** `requireAuth`
- **200 OK:** `AccountExportData` (`user`, `watchHistory`, `likedVideoIds`, `savedVideoIds`, `watchLaterVideoIds`, `playlists`, `subscribedCreatorIds`, `exportedAt`).

### `DELETE /api/user/account`
- **Auth:** `requireAuth`
- **Body (JSON):** `{ "password": "string" }` OR `{ "confirm": true }`
- **200 OK:** `{ "success": true, "message": "Account permanently deleted" }`

### `POST /api/auth/become-creator`
- **Auth:** `requireAuth`
- **200 OK:** `{ "user": UserProfile, "message": "Welcome to the CHENLLA Creator Program!" }`

---

## 3. Discovery, Search, Trending & PULSE (Shorts)

### `GET /api/search` *(searchRateLimiter)*
- **Auth:** `optionalAuth` (records query to user search history when authenticated and `q` is non-empty)
- **Query Params:** `q` (sanitized, max 200 chars), `category`, `duration`, `sort`, `page` (default `1`), `limit` (default `20`, max `50`)
- **200 OK:**
```json
{
  "query": "string",
  "videos": [Video],
  "creators": [Creator],
  "total": 0,
  "page": 1,
  "limit": 20,
  "totalPages": 1,
  "suggestions": ["string"]
}
```

### `GET /api/search/suggestions`
- **Auth:** Public
- **Query Params:** `q` (max 100 chars)
- **200 OK:** `{ "suggestions": ["string"] }` (max 8)

### Search History
- `GET /api/search/history` (`requireAuth`) → `200 { "history": ["string"] }` (up to 15)
- `POST /api/search/history` (`requireAuth`, body `{ "query": "string" }`) → `200 { "success": true, "history": ["string"] }`
- `DELETE /api/search/history/:query` (`requireAuth`) → `200 { "success": true, "removed": boolean }`
- `DELETE /api/search/history` (`requireAuth`) → `200 { "success": true, "message": "Search history cleared" }`

### `GET /api/trending` & `GET /api/videos/trending`
- **Auth:** `optionalAuth`
- **200 OK:** `{ "videos": [Video] }` (enriched with `isLiked`, `isSaved`, `creator.isFollowed`)

### `GET /api/recommendations` & `GET /api/videos/recommendations`
- **Auth:** `optionalAuth`
- **Query Params:** `currentVideoId`, `limit` (default `12`, max `50`)
- **200 OK:** `{ "videos": [Video] }`

### `GET /api/explore`
- **Auth:** `optionalAuth`
- **200 OK:** `{ "trending": [Video], "newUploads": [Video], "popularCategories": [...], "recommendedCreators": [Creator], "recommendedVideos": [Video] }`

### `GET /api/shorts` *(PULSE Feed)*
- **Auth:** `optionalAuth`
- **Query Params:** `page` (default `1`), `limit` (default `10`, max `50`)
- **200 OK:**
```json
{
  "success": true,
  "data": [Video],
  "shorts": [Video],
  "total": 0,
  "page": 1,
  "limit": 10,
  "totalPages": 1,
  "pagination": { "total": 0, "page": 1, "limit": 10, "totalPages": 1 }
}
```

---

## 4. Videos, Uploads, Streaming & HLS

### `GET /api/videos`
- **Auth:** `optionalAuth`
- **Query Params:** `search`, `category`, `duration`, `sort`, `creatorId`, `visibility`, `isShort` (`'true'|'false'`), `page` (default `1`), `limit` (default `50`, max `100`)
- **200 OK:** `{ "videos": [Video], "total": number, "page": number, "limit": number, "totalPages": number }`

### `GET /api/videos/:id`
- **Auth:** `optionalAuth`
- **Access:** `removed` videos return `404` for non-admin; `draft` or `visibility === 'private'` return `403` unless owner or admin.
- **200 OK:** `{ "video": Video }` (includes `comments`, `isLiked`, `isSaved`, `creator.isFollowed`)

### `GET /api/videos/:id/related`
- **Auth:** `optionalAuth`
- **Query Params:** `limit` (default `10`, max `30`)
- **200 OK:** `{ "videos": [Video] }`

### `POST /api/videos/upload`
- **Auth:** `requireAuth`, `requireCreator` (rejects `403` if `publishingSuspended` or `restrictions.canUpload === false`)
- **Content-Type:** `multipart/form-data`
- **Multipart Fields:**
  - `video` *(required, max 1 file, max 500 MB)*: `.mp4`, `.webm`, `.mov`, `.mkv`
  - `thumbnail` *(optional, max 1 file)*: `.jpg`, `.jpeg`, `.png`, `.webp`
- **Form Text Fields:**
  - `title` *(required)*
  - `description` *(optional)*
  - `category` *(optional, default `'Entertainment'`)*
  - `tags` *(optional: JSON string array or comma-separated string, default `['CHENLLA']`)*
  - `visibility` *(optional: `'public'|'unlisted'|'private'`, default `'public'`)*
  - `presetThumbnail` *(optional URL fallback if no `thumbnail` file)*
  - `status` / `isDraft` (`status === 'draft'` or `isDraft === 'true'`)
  - **Caveat:** `isShort`, `aspectRatio`, and `duration` are **not** read from `req.body`; backend initializes `duration: '04:15'`, `durationSec: 255`.
- **201 Created:** `{ "video": Video, "message": "..." }`

### Video Lifecycle & Management
- `PUT /api/videos/:id` (`requireAuth`, owner or admin) — Body: `{ title, description, category, tags, visibility, thumbnail, status }` → `200 { "video": Video }`
- `DELETE /api/videos/:id` (`requireAuth`, owner or admin) — Deletes DB record, video/thumbnail files, and HLS dir → `200 { "success": true, "message": "Video deleted" }`
- `POST /api/videos/:id/publish` (`requireAuth`, `requireCreator`) — Body: `{ visibility? }` → `200 { "video": Video, "message": "Video published successfully" }`
- `POST /api/videos/:id/unpublish` (`requireAuth`, `requireCreator`) — Moves to `'draft'` → `200 { "video": Video, "message": "Video moved to drafts" }`
- `POST /api/videos/:id/thumbnail` (`requireAuth`, `requireCreator`, multipart field `thumbnail`) → `200 { "video": Video, "thumbnailUrl": string, "message": "Thumbnail updated successfully" }`
- `GET /api/creator/drafts` (`requireAuth`, `requireCreator`) → `200 { "drafts": [Video] }`
- `POST /api/creator/drafts` (`requireAuth`, `requireCreator`, JSON `{ title, description, category, tags, visibility, presetThumbnail }`) → `201 { "video": Video, "message": "Draft saved successfully" }`

### Video Engagement
- `POST /api/videos/:id/views` (`optionalAuth`) — 30-second cooldown per `viewerKey` (`user.id` or IP) → `200 { "counted": boolean, "views": number }`
- `POST /api/videos/:id/like` (`requireAuth`) → `200 { "isLiked": boolean, "totalLikes": number, "likes": number }`
- `POST /api/videos/:id/save` (`requireAuth`) → `200 { "success": true, "isSaved": boolean, "savedVideoIds": [string] }`
- `GET /api/user/saved` (`requireAuth`) → `200 { "videos": [Video] }`
- `POST /api/videos/:id/report` (`requireAuth`, body `{ reason, details? }`) → `200 { "success": true, "report": AdminReport, "message": "..." }`

### Streaming & HLS Playback
- `GET /api/videos/:id/stream` (`optionalAuth`) — HTTP `200` / `206 Partial Content` / `416` byte-range video stream (`Accept-Ranges: bytes`). Enforces `moderationStatus !== 'removed'` and `visibility !== 'private'` checks (`403`/`404`).
- `GET /api/storage/videos/:filename` (`optionalAuth`) — Direct filename byte-range stream with the same DB existence, moderation, and private ownership checks.
- `GET /api/videos/:id/qualities` (`optionalAuth`) → `200 { "defaultQuality": "Auto", "qualities": [...], "hlsAvailable": boolean, "masterPlaylistUrl": "/api/videos/:id/hls/master.m3u8" | null }`
- `GET /api/videos/:id/processing-status` (`optionalAuth`) → `200 { "videoId": string, "processingStatus": string, "hlsReady": boolean, "job": TranscodeJob | null }`
- `GET /api/videos/:id/hls/master.m3u8` (`optionalAuth`) → `application/vnd.apple.mpegurl`, `Access-Control-Allow-Origin: *` (`404` if not yet transcoded/available)
- `GET /api/videos/:id/hls/:file` (`optionalAuth`) — Only `.m3u8` (`application/vnd.apple.mpegurl`) and `.ts` (`video/MP2T`) allowed; path-traversal protected (`400` invalid ext, `403` restricted, `404` missing).

---

## 5. Creators, Channels, BOND & TRIBE

- `GET /api/creators` (`optionalAuth`) → `200 { "creators": [Creator] }`
- `GET /api/channels/:handle` (`optionalAuth`) → `200 { "channel": CreatorChannel, "featuredVideo"?: Video, "latestUploads": [Video], "popularVideos": [Video], "playlists": [DBPlaylist] }` (`404` if not found)
- `GET /api/channels/by-id/:id` (`optionalAuth`) → `200 { channel, featuredVideo, latestUploads, popularVideos, playlists }`
- `GET /api/channels/:handle/videos` (`optionalAuth`, query `sort, search, page, limit`) → `200 { "videos": [Video], "total", "page", "limit", "totalPages" }`
- `GET /api/channels/:handle/shorts` (`optionalAuth`) → `200 { "shorts": [Video] }`
- `GET /api/channels/:handle/playlists` (public) → `200 { "playlists": [Playlist] }`
- `POST /api/channels/:handle/subscribe` (`requireAuth`) — **TRIBE** toggle (cannot subscribe to self: `400`) → `200 { "success": true, "isSubscribed": boolean, "subscriberCount": number }`
- `POST /api/channels/:handle/report` (`requireAuth`, body `{ reason, details? }`) → `200 { "success": true, "report", "message" }`
- `GET /api/creators/:id` (`optionalAuth`) → `200 { "creator": CreatorChannel, "videos": [Video] }`
- `POST /api/creators/:id/follow` (`requireAuth`) — **BOND** toggle → `200 { "isFollowing": boolean, "followersCount": number }`
- `POST /api/creators/:id/subscribe` (`requireAuth`) — **TRIBE** alias → `200 { "success": true, "isSubscribed": boolean, "subscriberCount": number }`
- `GET /api/me/subscriptions` (`requireAuth`) → `200 { "subscriptions": [CreatorChannel] }`

### Creator Studio (`requireAuth` + `requireCreator`)
- `GET /api/creator/dashboard` → `200 { analytics, videos, publishedVideos, draftVideos, removedVideos, recentUploads, topPerforming }`
- `GET /api/creator/subscribers` (query `search, page, limit`) → `200 { subscribers, total, page, limit, totalPages }`
- `GET /api/creator/analytics` → `200 { "analytics": ChannelAnalytics }`
- `PUT /api/creator/channel` → `200 { "success": true, "message", "channel": CreatorChannel, "user": UserProfile }`
- `POST /api/creator/upload-avatar` (multipart `avatar`, max 5 MB, magic-byte checked) → `200 { "success": true, "url", "filename", "message" }`
- `POST /api/creator/upload-banner` (multipart `banner`, max 10 MB, magic-byte checked) → `200 { "success": true, "url", "filename", "message" }`

---

## 6. Comments

- `GET /api/videos/:id/comments` (public, query `sort='top'|'newest'`) → `200 { "comments": [Comment] }`
- `POST /api/videos/:id/comments` (`requireAuth`, body `{ "content": "string (1..1000 chars)" }` or `{ "text": "string" }`, optional `"parentCommentId"`) → `201 { "comment": Comment }` (`403` if `restrictions.canComment === false`; `400` if empty, `>1000` chars, or flagged by spam filter)
- `DELETE /api/comments/:id` (`requireAuth`, owner only) → `200 { "success": true }` (`403` otherwise)
- `POST /api/comments/:id/like` (`requireAuth`) → `200 { "id": string, "likes": number, "isLikedByUser": boolean }` *(Note: toggles/updates comment likes in DB)*

---

## 7. Playlists

- `GET /api/playlists` (`requireAuth`) → `200 { "playlists": [Playlist] }`
- `GET /api/playlists/:id` (`optionalAuth`) → `200 { "playlist": Playlist }` (`404` if missing or private & not owner)
- `POST /api/playlists` (`requireAuth`, body `{ title, description?, isPrivate?, visibility? }`) → `201 { "playlist": Playlist }` (`403` if `canCreatePlaylists === false`)
- `PUT /api/playlists/:id` (`requireAuth`, owner only, body `{ title?, description?, isPrivate?, visibility? }`) → `200 { "playlist": Playlist }`
- `DELETE /api/playlists/:id` (`requireAuth`, owner only) → `200 { "success": true }`
- `POST /api/playlists/:id/videos` (`requireAuth`, owner only, body `{ "videoId": "string" }`) → `200 { "success": true }`
- `DELETE /api/playlists/:id/videos/:videoId` (`requireAuth`, owner only) → `200 { "success": true }`
- `PUT /api/playlists/:id/reorder` (`requireAuth`, owner only, body `{ "videoIds": [string] }`) → `200 { "success": true }`

---

## 8. Watch History, Watch Later & Liked Videos

- `GET /api/history` (`requireAuth`) → `200 { "history": [WatchHistoryItem] }`
- `GET /api/history/continue-watching` (`requireAuth`) → `200 { "items": [WatchHistoryItem] }`
- `POST /api/history` (`requireAuth`, body `{ videoId, progressPercent?, lastPositionSec?, durationSec? }`) → `200 { "success": true }`
- `DELETE /api/history/:videoId` (`requireAuth`) → `200 { "success": boolean }`
- `DELETE /api/history` (`requireAuth`) → `200 { "success": true }`
- `PUT /api/history/pause` (`requireAuth`, body `{ "paused": boolean }`) → `200 { "success": true, "historyPaused": boolean }`
- `GET /api/user/watch-later` (`requireAuth`) → `200 { "videos": [Video] }`
- `POST /api/user/watch-later/:videoId` (`requireAuth`) → `200 { "success": true, "isWatchLater": boolean, "watchLaterVideoIds": [string] }`
- `DELETE /api/user/watch-later/:videoId` (`requireAuth`) → `200 { "success": boolean, "watchLaterVideoIds": [string] }`
- `GET /api/user/liked` (`requireAuth`) → `200 { "videos": [Video] }`

---

## 9. Notifications

- `GET /api/notifications` (`requireAuth`) → `200 { "notifications": [NotificationItem], "unreadCount": number }`
- `PATCH /api/notifications/:id/read` (`requireAuth`) → `200 { "success": boolean }`
- `POST /api/notifications/read-all` (`requireAuth`) → `200 { "success": true }`

---

## 10. Reports & Admin Moderation

### General Report Submission
- `POST /api/reports` (`requireAuth`, body `{ targetType?, videoId?, channelId?, commentId?, playlistId?, reason, details?, copyrightInfo? }`) → `201 { "success": true, "report", "message" }`

### Admin Console (`requireAuth` + `requireAdmin`)
- `GET /api/admin/stats` → `200 { "success": true, "stats": PlatformStats }`
- `GET /api/admin/reports` (query `status, targetType, reason, limit, offset`) → `200 { "success": true, "reports": [AdminReport], "total" }`
- `POST /api/admin/reports/:id/action` (body `{ status: 'pending'|'under_review'|'resolved'|'dismissed', action?, notes? }`) → `200 { "success": true, "message" }`
- `GET /api/admin/videos` (query `status, category, search, limit, offset`) → `200 { "success": true, "videos", "total" }`
- `PATCH /api/admin/videos/:id/moderation` (body `{ status: 'active'|'under_review'|'restricted'|'removed', reason? }`) → `200 { "success": true, "message" }`
- `GET /api/admin/users` (query `search, role, status, limit, offset`) → `200 { "success": true, "users": [AdminUserItem], "total" }`
- `PATCH /api/admin/users/:id/status` (body `{ status: 'active'|'suspended', reason? }`) → `200 { "success": true, "message" }`
- `PATCH /api/admin/users/:id/restrictions` (body `{ restrictions: { canUpload?, canComment?, canCreatePlaylists? }, reason? }`) → `200 { "success": true, "message" }`
- `DELETE /api/admin/users/:id` (body `{ reason? }`) → `200 { "success": true, "message" }`
- `PATCH /api/admin/creators/:id/verified` (body `{ verified: boolean, reason? }`) → `200 { "success": true, "verified", "message" }`
- `PATCH /api/admin/creators/:id/publishing` (body `{ suspended: boolean, reason? }`) → `200 { "success": true, "suspended", "message" }`
- `POST /api/admin/creators/:id/strike` (body `{ reason }`) → `200 { "success": true, "strikes", "suspended" }`
- `DELETE /api/admin/creators/:id/strike` (body `{ strikeId?, reason? }`) → `200 { "success": true, "strikes" }`
- `GET /api/admin/comments` (query `search, limit, offset`) → `200 { "success": true, "comments", "total" }`
- `PATCH /api/admin/comments/:id/hide` (body `{ hidden: boolean, reason? }`) → `200 { "success": true, "message" }`
- `DELETE /api/admin/comments/:id` (body `{ reason? }`) → `200 { "success": true, "message" }`
- `GET /api/admin/playlists` (query `search, limit, offset`) → `200 { "success": true, "playlists", "total" }`
- `PATCH /api/admin/playlists/:id/visibility` (body `{ visibility: 'public'|'unlisted'|'private', reason? }`) → `200 { "success": true, "message" }`
- `DELETE /api/admin/playlists/:id` (body `{ reason? }`) → `200 { "success": true, "message" }`
- `GET /api/admin/audit-logs` (query `targetType, action, limit, offset`) → `200 { "success": true, "logs": [AdminAuditLog], "total" }`
- `GET /api/admin/audit` → `200 { "success": true, "audit": DatabaseAuditResult }`
- `POST /api/admin/repair` → `200 { "success": true, "repair": DatabaseAuditResult, "message" }`
- `GET /api/admin/backups` → `200 { "success": true, "backups": [...] }`
- `POST /api/admin/backups` → `201 { "success": true, "backup": ..., "message" }`
- `POST /api/admin/backups/restore` (body `{ filename }`) → `200 { "success": true, "restore": ..., "message" }`

---

## 11. Static Public Uploads
- `GET /uploads/thumbnails/<filename>` → `express.static(THUMBNAILS_DIR)`
- `GET /uploads/images/<filename>` → `express.static(IMAGES_DIR)`
- **Note:** `/uploads/videos` is **not** statically mounted. Video playback must go through `/api/videos/:id/stream`, `/api/storage/videos/:filename`, or `/api/videos/:id/hls/master.m3u8` (or R2 CDN URLs if `STORAGE_PROVIDER=r2` and public).
