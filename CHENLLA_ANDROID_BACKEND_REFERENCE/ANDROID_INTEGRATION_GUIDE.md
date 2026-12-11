# CHENLLA — Native Android Integration Guide

This guide describes how to connect an existing native Android application (Kotlin + Retrofit/OkHttp + Media3/ExoPlayer + Coil/Glide) to the verified CHENLLA backend **without modifying the backend**.

---

## 1. Environment Base URLs & Network Configuration

| Environment | Base URL |
|---|---|
| Staging (Render) | `https://chenlla-staging.onrender.com/` |
| Local Emulator (Host port 3000) | `http://10.0.2.2:3000/` |
| Physical Device (LAN) | `http://<host-lan-ip>:3000/` |

### Critical Networking Details
1. **Cleartext HTTP for Local Dev:** Android 9+ blocks `http://10.0.2.2:3000` unless configured in `network_security_config.xml` for debug builds. Production/staging (`https://chenlla-staging.onrender.com`) uses HTTPS (`Strict-Transport-Security` active).
2. **Render Free-Tier Cold Starts:** Render web services may take **30–55 seconds** on the first request after idle sleep (`STAGING_DEPLOYMENT.md`). Configure OkHttp timeouts accordingly for standard calls vs large video uploads:
   - Standard API `OkHttpClient`: `connectTimeout(30s)`, `readTimeout(60s)`, `writeTimeout(30s)`
   - Upload `OkHttpClient`: `connectTimeout(30s)`, `writeTimeout(10m)`, `readTimeout(5m)`
3. **CORS & Custom Headers:**
   - Native OkHttp requests do **not** send a browser `Origin` header, so CORS middleware (`server.ts:69`) allows all native Android HTTP/ExoPlayer requests cleanly.
   - If you ever embed a WebView hitting the API with an `Origin` header, `Access-Control-Allow-Headers` only permits `Content-Type, Authorization, Range, X-Requested-With`. Keep custom headers (e.g., `X-App-Platform`) off WebView requests or keep native OkHttp calls origin-free.

---

## 2. Authentication & OkHttp Interceptor

### Token Storage
Store the JWT returned by `POST /api/auth/login` or `POST /api/auth/register` in **`EncryptedSharedPreferences`** (or encrypted DataStore) — do not store it in plain `SharedPreferences`.

### Auth Interceptor
Attach `Authorization: Bearer <token>` on requests when a token exists:
```kotlin
class AuthInterceptor(private val tokenProvider: () -> String?) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val original = chain.request()
        val token = tokenProvider()
        val request = if (!token.isNullOrBlank()) {
            original.newBuilder()
                .header("Authorization", "Bearer $token")
                .build()
        } else {
            original
        }
        return chain.proceed(request)
    }
}
```
- **No refresh endpoint exists:** A valid token lasts `30 days`. If an endpoint returns HTTP `401` (`Authentication required`, `Token has been revoked`, or `Invalid or expired token`), clear stored credentials and prompt the user to sign in again.
- **Suspended account handling (`403`):** Parse `{ "error", "suspended": true, "reason" }` from `403` error bodies to show the exact moderation suspension reason.
- **Session validation on app launch:** Call `GET /api/auth/me` on cold start if a token is stored to refresh `UserProfile` (role, `subscribedCreators`, `likedVideoIds`, `savedVideoIds`, `watchLaterVideoIds`, `preferences`).

---

## 3. URL Resolution Helper (Relative vs Absolute Media URLs)

Backend responses return both **relative paths** (e.g. `/api/storage/videos/clip.mp4`, `/api/videos/vid_123/hls/master.m3u8`, `/uploads/thumbnails/t.jpg`, `/uploads/images/a.png`) and **absolute URLs** (seeded Unsplash URLs or Cloudflare R2 CDN URLs).

Always normalize URLs on Android before passing them to Coil/Glide or ExoPlayer:
```kotlin
fun resolveMediaUrl(baseUrl: String, rawUrl: String?): String? {
    if (rawUrl.isNullOrBlank()) return null
    return if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
        rawUrl
    } else {
        "${baseUrl.trimEnd('/')}/${rawUrl.trimStart('/')}"
    }
}
```

---

## 4. Video Playback (Media3 / ExoPlayer)

### Playback Source Selection
Use `processingStatus`, `hlsUrl`, `videoUrl`, or `GET /api/videos/:id/qualities`:
1. **HLS Adaptive Bitrate (Preferred when `processingStatus == "ready"` or `hlsAvailable == true`):**
   - URL: `${BASE_URL}api/videos/${videoId}/hls/master.m3u8`
   - Variants: `1080p`, `720p`, `480p`, `360p` (`DefaultTrackSelector` handles ABR automatically).
2. **Progressive HTTP 206 Byte-Range Fallback (When `processingStatus == "direct_stream" | "processing"` or HLS returns `404`):**
   - URL: `${BASE_URL}api/videos/${videoId}/stream` (or resolved `video.videoUrl` when remote/CDN).
   - ExoPlayer's `DefaultHttpDataSource.Factory` automatically issues HTTP `Range: bytes=...` requests compatible with `streamVideoFile()` (`206 Partial Content`).

### Critical Rule for Private Videos & Shared DataSource Headers
If a user plays their own **private** video (`visibility == "private"`), `/api/videos/:id/stream`, `/api/storage/videos/:filename`, `/api/videos/:id/hls/master.m3u8`, and `.m3u8`/`.ts` segment requests all enforce `optionalAuth` ownership checks (`403` if unauthenticated).
- Configure Media3 `DefaultHttpDataSource.Factory` with `Authorization: Bearer <token>` on every request when signed in so both master playlists and `.ts` segments authorize properly.

### Analytics & Watch Progress Sync
- **View Count:** Call `POST /api/videos/{id}/views` when playback starts (backend applies a 30-second per-viewer cooldown).
- **Continue Watching / History:** Periodically call `POST /api/history` with:
  ```json
  {
    "videoId": "vid_...",
    "progressPercent": 42.5,
    "lastPositionSec": 108,
    "durationSec": 255
  }
  ```
  (Requires auth; respects user's `historyPaused` preference server-side.)

---

## 5. PULSE, BOND & TRIBE Mapping

| Android Screen / Feature | Exact Endpoint(s) |
|---|---|
| **PULSE Vertical Feed** | `GET /api/shorts?page=1&limit=10` (returns `{ shorts, data, pagination }`) |
| **Channel PULSE Tab** | `GET /api/channels/{handle}/shorts` |
| **BOND Toggle (Follow Creator)** | `POST /api/creators/{creatorId}/follow` → `{ isFollowing, followersCount }` |
| **TRIBE Toggle (Join/Leave Channel)** | `POST /api/channels/{handle}/subscribe` or `POST /api/creators/{id}/subscribe` → `{ success, isSubscribed, subscriberCount }` |
| **My TRIBES List** | `GET /api/me/subscriptions` → `{ subscriptions: [CreatorChannel] }` |
| **Creator Studio TRIBE Members** | `GET /api/creator/subscribers?search=&page=1&limit=20` |
| **CIRCLE / ALLY** | **Do not call APIs** — no backend endpoints exist yet (UI copy only on web). |

---

## 6. Multipart Uploads (Retrofit + Streaming `RequestBody`)

### Prerequisites
- User must have `role == "creator"` or `"admin"` (`POST /api/videos/upload` enforces `requireCreator`).
- Standard `'user'` accounts can upgrade first via `POST /api/auth/become-creator`.

### Uploading a Video (`POST /api/videos/upload`)
Use a streaming `RequestBody` (reading from `ContentResolver` `InputStream` / file descriptor) — **never** load a multi-hundred-MB video into a `ByteArray` in RAM.
- Part `"video"`: filename with `.mp4` / `.webm` / `.mov` / `.mkv`, valid video MIME type (e.g. `video/mp4`) — **must contain real media magic bytes**, as the backend validates the first 64 bytes (`validateFileMagicBytes`).
- Optional Part `"thumbnail"`: `.jpg` / `.png` / `.webp` (`image/jpeg`, `image/png`, `image/webp`).
- Text Parts (`text/plain`): `title` *(required)*, `description`, `category`, `tags` *(JSON array string e.g. `["CHENLLA","short"]` or comma-separated — include `"short"` if uploading a PULSE clip)*, `visibility` (`"public"` | `"unlisted"` | `"private"`), `isDraft` (`"true"` | `"false"`).

### Uploading Avatar / Banner
- Standard User Avatar: `POST /api/user/upload-avatar` — part name `"avatar"`, `<= 5 MB`, JPG/PNG/WebP.
- Creator Avatar: `POST /api/creator/upload-avatar` — part name `"avatar"`, `<= 5 MB`, JPG/PNG/WebP.
- Creator Banner: `POST /api/creator/upload-banner` — part name `"banner"`, `<= 10 MB`, JPG/PNG/WebP.

---

## 7. Rate Limiting & Error Handling

- Auth endpoints (`/api/auth/login`, `/api/auth/register`, `/api/auth/forgot-password`): max **30 req/min/IP**.
- Search (`/api/search`): max **120 req/min/IP** — **debounce search input** by 300–400ms on Android to stay comfortably within quota.
- Handle HTTP `429` by reading `X-RateLimit-Reset` (Unix epoch seconds) or showing the `{ "error" }` message.
- Parse `{ "error": "..." }` from all non-2xx responses (400, 401, 403, 404, 416, 429, 500, 503).
