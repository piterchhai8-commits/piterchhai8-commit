# CHENLLA — Media Upload, Transcoding & Streaming Documentation

**Verified Source Files:** `server/storage.ts`, `server/storageProvider.ts`, `server/transcoder.ts`, `server.ts`

---

## 1. Local Storage Directory Structure

Controlled by `UPLOADS_DIR` (default: `<project_root>/uploads`):
- `VIDEOS_DIR`: `$UPLOADS_DIR/videos` *(NOT statically served)*
- `HLS_DIR`: `$UPLOADS_DIR/videos/hls/<videoId>/` *(served via `/api/videos/:id/hls/*`)*
- `THUMBNAILS_DIR`: `$UPLOADS_DIR/thumbnails` *(statically served at `/uploads/thumbnails/*`)*
- `IMAGES_DIR`: `$UPLOADS_DIR/images` *(statically served at `/uploads/images/*`)*

`dbService.deleteVideo()` (`server/db.ts`) uses `VIDEOS_DIR` and `THUMBNAILS_DIR` directly (with `path.basename` path-traversal sanitization), and `DELETE /api/videos/:id` removes `HLS_DIR/<videoId>` recursively.

---

## 2. Upload Endpoints, Limits & File Validation

### Multer Constraints (`server/storage.ts:44-98`)
| Endpoint | Middleware | Allowed Field(s) | Allowed Extensions | Allowed MIME Types | Max Size | Magic-Byte Check |
|---|---|---|---|---|---|---|
| `POST /api/videos/upload` | `uploadMiddleware.fields` | `video` (req, max 1), `thumbnail` (opt, max 1) | Video: `.mp4`, `.webm`, `.mov`, `.mkv`; Image: `.jpg`, `.jpeg`, `.png`, `.webp` | Video: `video/mp4`, `video/webm`, `video/quicktime`, `video/x-matroska`, `video/ogg`; Image: `image/jpeg`, `image/png`, `image/webp` | `500 MB` | **Yes** (`validateAndCleanUpload`) |
| `POST /api/videos/:id/thumbnail` | `uploadMiddleware.single('thumbnail')` | `thumbnail` (max 1) | `.jpg`, `.jpeg`, `.png`, `.webp` | `image/jpeg`, `image/png`, `image/webp` | `500 MB` (multer limit) | **Yes** |
| `POST /api/creator/upload-avatar` | `imageUploadMiddleware.single('avatar')` | `avatar` (max 1) | `.jpg`, `.jpeg`, `.png`, `.webp` | `image/jpeg`, `image/png`, `image/webp` | `5 MB` (route check; 10 MB multer) | **Yes** |
| `POST /api/creator/upload-banner` | `imageUploadMiddleware.single('banner')` | `banner` (max 1) | `.jpg`, `.jpeg`, `.png`, `.webp` | `image/jpeg`, `image/png`, `image/webp` | `10 MB` | **Yes** |
| `POST /api/user/upload-avatar` | `imageUploadMiddleware.single('avatar')` | `avatar` (max 1) | `.jpg`, `.jpeg`, `.png`, `.webp` | `image/jpeg`, `image/png`, `image/webp` | `5 MB` (route check; 10 MB multer) | **Gap:** Missing `validateAndCleanUpload` call in `server.ts:379-401` |

### 64-Byte Magic-Byte Signature Check (`server/storage.ts:111-234`)
Reads only the first 64 bytes on disk (zero full-file RAM buffering):
1. Rejects ELF (`\x7fELF`) and Windows PE (`MZ`) binaries.
2. Rejects HTML/PHP/JS/XML/shell text prefixes (`<!doctype`, `<html`, `<?php`, `<script`, `#!/`, `import `, etc.).
3. Verifies container/image headers:
   - Videos: `ftyp`/`moov`/`mdat` (MP4/MOV), EBML `1A 45 DF A3` (WebM/MKV), `OggS` (OGG).
   - Images: `FF D8 FF` (JPEG), `89 50 4E 47 0D 0A 1A 0A` (PNG), `RIFF....WEBP` (WebP).
   - Automatically deletes rejected temp files on failure.

### Known Upload Route Caveat for Android
In `POST /api/videos/upload` (`server.ts:809-899`):
- Only `title`, `description`, `category`, `tags`, `visibility`, `presetThumbnail`, `status`, and `isDraft` are parsed from `req.body`.
- `duration` is initialized to `'04:15'` (`durationSec: 255`), and `isShort` / `aspectRatio` are **not** read from `req.body`.
- **Android Workaround:** To ensure an uploaded vertical video appears in the **PULSE** (`GET /api/shorts`) feed without backend edits, include `'short'` or `'shorts'` in the `tags` array/string (`server/db.ts:1690` matches `v.tags` containing `'short'` or `'shorts'`).

---

## 3. HLS Transcoding Pipeline (`server/transcoder.ts`)

When `POST /api/videos/upload` succeeds:
1. Video is saved immediately with `processingStatus: 'processing'`, `hlsUrl: '/api/videos/<id>/hls/master.m3u8'`.
2. `transcoderService.enqueueTranscode(videoId, filePath)` queues background processing:
   - **Small test files (`< 1000` bytes):** Generates spec-compliant synthetic HLS segments (`1080p`, `720p`, `480p`, `360p`) for test suites.
   - **Normal video files:** Spawns `FFmpeg` (`FFMPEG_PATH` or `/usr/bin/ffmpeg` or `ffmpeg` in `PATH`) for 4 renditions (`libx264` + `aac`, 4s VOD segments `*_000.ts`):
     - `1080p`: `1920x1080`, `3200k` video, `128k` audio (`BANDWIDTH=3400000`)
     - `720p`: `1280x720`, `1800k` video, `128k` audio (`BANDWIDTH=2000000`)
     - `480p`: `854x480`, `800k` video, `96k` audio (`BANDWIDTH=950000`)
     - `360p`: `640x360`, `400k` video, `64k` audio (`BANDWIDTH=500000`)
   - Writes `master.m3u8` and variant playlists (`<rendition>.m3u8`) + `.ts` segments to `HLS_DIR/<videoId>/` (and uploads to R2 if `STORAGE_PROVIDER=r2`).
   - Updates `processingStatus: 'ready'`.
   - **Fallback if FFmpeg fails / is unavailable:** Sets `processingStatus: 'direct_stream'` so players can seamlessly fall back to `GET /api/videos/:id/stream` (or `video.videoUrl`).

---

## 4. Video Streaming & HTTP 206 Byte-Range Protocol

Both `GET /api/videos/:id/stream` and `GET /api/storage/videos/:filename` use `streamVideoFile()` (`server/storage.ts:237-366`) or `R2StorageProvider.streamVideo()`:
- **Headers:** `Accept-Ranges: bytes`, `Cache-Control: public, max-age=3600`
- **With `Range` header (`bytes=start-end`, `bytes=start-`, `bytes=-suffix`):**
  - Responds **`206 Partial Content`** with `Content-Range: bytes <start>-<end>/<fileSize>`, `Content-Length: <chunkSize>`, and `Content-Type` (`video/mp4`, `video/webm`, `video/quicktime`, `video/x-matroska`).
  - Destroys file read stream immediately if client closes connection (`req.on('close')`).
  - Invalid/out-of-bounds ranges return **`416 Range Not Satisfiable`** with `Content-Range: bytes */<fileSize>`.
- **Without `Range` header:** Responds **`200 OK`** with full `Content-Length`.
- **HLS Delivery:**
  - `GET /api/videos/:id/hls/master.m3u8` → `Content-Type: application/vnd.apple.mpegurl`, `Access-Control-Allow-Origin: *`
  - `GET /api/videos/:id/hls/:file` → `.m3u8` (`application/vnd.apple.mpegurl`, `max-age=3600`) or `.ts` (`video/MP2T`, `max-age=86400, immutable`).
  - Relative playlist entries (`720p.m3u8`, `720p_000.ts`) resolve naturally under `/api/videos/:id/hls/`.

---

## 5. Cloud Storage Mode (`STORAGE_PROVIDER=r2`)

When `STORAGE_PROVIDER=r2` is active (`server/storageProvider.ts`):
- **Public videos** return `${R2_PUBLIC_URL}/videos/<filename>` (or `/api/storage/videos/<filename>` if `R2_PUBLIC_URL` unset).
- **Private videos** *always* return `/api/storage/videos/<filename>` so R2 credentials & access checks stay server-enforced.
- **Thumbnails & images** return `${R2_PUBLIC_URL}/thumbnails/<filename>` and `${R2_PUBLIC_URL}/images/<filename>`.
- Android image/video loaders must handle both **relative paths** (`/uploads/thumbnails/...`, `/api/videos/.../stream`) resolved against `BASE_URL` **and absolute HTTPS URLs** (`https://images.unsplash.com/...` on seeded videos or `https://media.chenlla.com/...` on R2).
