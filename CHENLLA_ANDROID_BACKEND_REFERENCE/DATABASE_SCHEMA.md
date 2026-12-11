# CHENLLA — Database Schema & Persistence Reference

**Verified Source Files:** `server/db.ts` (`DatabaseSchema`), `server/database/schema.sql`, `server/database/postgres.ts`  
**Active Verified Mode:** `DATABASE_TYPE=json` (`$DATA_DIR/chenlla_db.json`)  
**Total Collections / Tables:** `12`

---

## 1. JSON Persistence Engine (`DATABASE_TYPE=json`)

- **File Location:** `DB_DIR` (`process.env.DATA_DIR` or `./data`), file `chenlla_db.json` (with legacy migration support from `vivora_db.json`).
- **Write Safety (`saveDB()`):** Writes to a temporary file (`chenlla_db.json.tmp.<pid>.<ts>`) and atomically renames over `chenlla_db.json`.
- **Backups:** Stored under `$DATA_DIR/backups/` via `GET /api/admin/backups`, `POST /api/admin/backups`, and `POST /api/admin/backups/restore`.
- **Integrity Audit:** `dbService.auditDatabaseIntegrity()` runs at startup and on `/api/admin/audit` or `/api/admin/repair`, cleaning orphaned comments/likes/playlist entries/watch history and deduplicating likes/followers.

---

## 2. Complete 12-Collection & PostgreSQL Schema Reference

### 1. `users` (`DBUser` / `users` table)
- **Primary Key:** `id` (`VARCHAR(64)`) — e.g., `usr_admin`, `usr_maya`, `usr_<timestamp>_<rand>`
- **Unique Fields:** `email` (`VARCHAR(255)`), `handle` (`VARCHAR(100)`)
- **Profile & Auth Fields:** `name`, `password_hash` (`passwordHash`, bcrypt cost 10 — **never returned in API responses**), `avatar`, `cover_image`, `banner`, `bio`, `category`, `location`, `website`, `social_links` (JSONB), `channel_visibility` (`'public' | 'unlisted' | 'private'`), `verified` (boolean)
- **RBAC & Moderation:** `role` (`'user' | 'creator' | 'admin'`, default `'user'`), `status` (`'active' | 'suspended'`), `suspension_reason`, `publishing_suspended` (boolean), `restrictions` (`{ canUpload?, canComment?, canCreatePlaylists? }`), `strikes` (integer), `strike_history` (array of `{ id, reason, date, issuedBy }`)
- **Relations / Counters:** `subscribers_count`, `following_count`, `saved_video_ids` (`string[]`), `watch_later_video_ids` (`string[]`), `preferences` (`UserPreferences`)
- **Timestamps:** `created_at`, `updated_at`
- **Indexes (Postgres):** `LOWER(email)`, `LOWER(handle)`, `role`

### 2. `videos` (`Video` / `videos` table — also holds PULSE/Shorts)
- **Primary Key:** `id` (`VARCHAR(64)`) — e.g., `vid_<ts>_<rand>`, `draft_<ts>_<rand>`
- **Foreign Key:** `creator_id` (`creatorId` → `users(id) ON DELETE SET NULL`)
- **Core Metadata:** `title`, `description`, `category`, `tags` (`string[]` JSONB), `duration` (`'MM:SS'`), `duration_sec` (`INTEGER`), `views`, `upload_date`, `likes`, `dislikes` *(column exists; no dislike API route)*
- **Media & Streaming:** `video_url` (`videoUrl`), `thumbnail`, `thumbnail_url` (`thumbnailUrl`), `renditions` (`qualities`/`renditions`), `hls_master_url` (`hlsUrl`/`hlsMasterUrl`), `hls_status` (`processingStatus`/`hlsStatus`: `'pending'|'processing'|'ready'|'failed'|'direct_stream'`), `hls_error`
- **Creator Snapshot:** `creator` / `creator_snapshot` (embedded `Creator` JSON object)
- **Lifecycle & Discovery Flags:** `visibility` (`'public'|'unlisted'|'private'`), `status` (`'uploading'|'processing'|'ready'|'failed'|'published'|'draft'`), `moderation_status` (`'active'|'under_review'|'restricted'|'removed'`), `moderation_reason`, `is_featured`, `is_trending`, `is_short` (`isShort`), `aspect_ratio` (`'9:16'|'16:9'|'1:1'`), `comments_count`, `scheduled_publish_at`
- **Indexes (Postgres):** `creator_id`, `(visibility, status, moderation_status)`, `is_short`, `created_at DESC`, `views DESC`

### 3. `comments` (`Comment` / `comments` table)
- **Primary Key:** `id`
- **Foreign Keys:** `video_id` → `videos(id) ON DELETE CASCADE`, `user_id` → `users(id) ON DELETE SET NULL`, `parent_comment_id` → `comments(id) ON DELETE CASCADE`
- **Fields:** `user` / `user_snapshot` (`{ id?, name, handle, avatar, verified? }`), `content`, `timestamp`, `likes`, `is_liked_by_user`, `replies` (`Comment[]`), `is_hidden`, `hidden_reason`, `original_content`, `created_at`, `updated_at`
- **Indexes (Postgres):** `video_id`, `user_id`, `parent_comment_id`

### 4. `likes` (`DBLike` / `likes` table)
- **Primary Key:** `id`
- **Foreign Keys:** `user_id` → `users(id) ON DELETE CASCADE`, `video_id` → `videos(id) ON DELETE CASCADE`
- **Constraint:** `UNIQUE (user_id, video_id)`
- **Indexes (Postgres):** `user_id`, `video_id`

### 5. `followers` (`DBFollower` / `followers` table — powers both BOND and TRIBE)
- **Primary Key:** `id`
- **Foreign Keys:** `follower_id` → `users(id) ON DELETE CASCADE`, `creator_id` → `users(id) ON DELETE CASCADE`
- **Constraint:** `UNIQUE (follower_id, creator_id)`
- **Indexes (Postgres):** `follower_id`, `creator_id`

### 6. `playlists` (`DBPlaylist` / `playlists` table)
- **Primary Key:** `id`
- **Foreign Key:** `user_id` → `users(id) ON DELETE CASCADE`
- **Fields:** `title`, `description`, `is_private`, `visibility` (`'public'|'unlisted'|'private'`), `thumbnail_url`, `video_ids` (`string[]` ordered JSONB array), `created_at`, `updated_at`
- **Indexes (Postgres):** `user_id`

### 7. `watchHistory` / `watch_history` (`DBWatchHistory`)
- **Primary Key:** `id`
- **Foreign Keys:** `user_id` → `users(id) ON DELETE CASCADE`, `video_id` → `videos(id) ON DELETE CASCADE`
- **Fields:** `progress_percent` (`NUMERIC(5,2)`), `last_position_sec`, `duration_sec`, `completed`, `last_watched_at`
- **Indexes (Postgres):** `user_id`, `video_id`, `last_watched_at DESC`

### 8. `notifications` (`NotificationItem` / `notifications` table)
- **Primary Key:** `id`
- **Foreign Key:** `user_id` → `users(id) ON DELETE CASCADE`
- **Fields:** `type` (`'follower'|'comment'|'reply'|'like'|'video_processed'`), `title`, `message`, `link`, `read` (boolean), `actor` (`{ name, avatar }`), `created_at`
- **Indexes (Postgres):** `(user_id, read)`

### 9. `reports` (`DBReport` / `reports` table)
- **Primary Key:** `id`
- **Foreign Key:** `reporter_id` → `users(id) ON DELETE SET NULL`
- **Fields:** `reporter_name`, `video_id`, `channel_id`, `comment_id`, `playlist_id`, `target_type` (`'video'|'channel'|'comment'|'playlist'`), `target_title`, `reason`, `details`, `status` (`'pending'|'under_review'|'resolved'|'dismissed'`), `created_at`, `resolved_at`, `resolved_by`, `action_taken`, `copyright_info` (JSONB: `{ claimantName?, claimantEmail?, originalWorkUrl?, statementConfirmed? }`)
- **Indexes (Postgres):** `status`, `created_at DESC`

### 10. `viewLogs` / `view_logs` (`DBViewLog`)
- **Primary Key:** `id`
- **Foreign Key:** `video_id` → `videos(id) ON DELETE CASCADE`
- **Fields:** `viewer_key` (`user.id` or IP string), `timestamp` (`BIGINT` epoch ms for 30-second anti-abuse cooldown)
- **Indexes (Postgres):** `(video_id, timestamp)`

### 11. `searchHistory` / `search_history` (`DBSearchHistory`)
- **Primary Key:** `id`
- **Foreign Key:** `user_id` → `users(id) ON DELETE CASCADE`
- **Fields:** `query` (`VARCHAR(255)`), `created_at`
- **Indexes (Postgres):** `(user_id, created_at DESC)`

### 12. `auditLogs` / `audit_logs` (`DBAuditLog`)
- **Primary Key:** `id`
- **Fields:** `admin_id`, `admin_email`, `action`, `target_type` (`'user'|'creator'|'channel'|'video'|'comment'|'playlist'|'system'`), `target_id`, `target_title`, `details`, `reason`, `ip`, `created_at`
- **Indexes (Postgres):** `created_at DESC`, `action`

---

## 3. Dual-Mode (JSON vs PostgreSQL) Parity Note

While `schema.sql` and `postgres.ts` define all 12 relational tables and CRUD methods, inspection of `server/db.ts` and `server.ts` shows that **active production staging runs `DATABASE_TYPE=json`**. In `DATABASE_TYPE=postgres` mode:
- **Async/Postgres-wired methods:** `getUserById` *(note: several routes in `server.ts` call `dbService` methods synchronously without `await`)*, `getVideos`, `toggleLike`, `toggleFollow`, `recordView`, `getCommentsForVideo`, `addComment`, `deleteComment`, `likeComment`, `getUserPlaylists`, `getPlaylistById`, `createPlaylist`, `updatePlaylist`, `deletePlaylist`, `addVideoToPlaylist`, `removeVideoFromPlaylist`, `reorderPlaylistVideos`, `getUserWatchHistory`, `getContinueWatching`, `recordWatchProgress`, `removeWatchHistoryItem`, `clearWatchHistory`, `getUserNotifications`, `markNotificationAsRead`, `markAllNotificationsRead`, `getReports`, `updateUserStatus`, `updateUserRestrictions`, `setCreatorVerified`, `setChannelPublishingSuspended`, `issueChannelStrike`, `removeChannelStrike`, `getAuditLogs`.
- **JSON-only (in-memory array) methods in `db.ts`:** `getChannel`, `getShorts`, `searchVideos`, `getExploreData`, `toggleSaveVideo`, `getUserWatchLaterVideos`, `getUserLikedVideos`, `updateUserPreferences`, `getPlatformStats`, `getModerationVideos`, `getAdminUsers`, `getAdminComments`, `getAdminPlaylists`, `auditDatabaseIntegrity`.
- **Android Team Impact:** Android simply talks to `/api/*` HTTP endpoints and does not connect directly to JSON or PostgreSQL. However, keep the server on `DATABASE_TYPE=json` until unawaited `dbService` calls and remaining JSON-only methods in `server/db.ts` are fully migrated if switching to PostgreSQL.
