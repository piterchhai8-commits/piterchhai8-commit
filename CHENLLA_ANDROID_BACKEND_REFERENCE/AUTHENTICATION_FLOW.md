# CHENLLA — Authentication & Authorization Flow

**Primary Source Files:** `server/auth.ts`, `server/config.ts`, `server.ts`, `src/services/api.ts`

---

## 1. Authentication Mechanism

CHENLLA uses **stateless JSON Web Tokens (JWT)** transmitted exclusively via the HTTP `Authorization` header:

```http
Authorization: Bearer <token>
```

- **No cookies** (`Set-Cookie` is never sent).
- **No CSRF tokens** (pure Bearer header authentication).
- **No refresh token endpoint** (`POST /api/auth/refresh` does not exist).
- **No third-party OAuth** (Google/Apple Sign-In is not implemented).

### JWT Payload & Signing (`server/auth.ts:42-54`)
Tokens are signed with HS256 using `jsonwebtoken`:
```json
{
  "id": "usr_...",
  "email": "user@example.com",
  "role": "user | creator | admin",
  "handle": "username",
  "jti": "<crypto.randomUUID()>",
  "iat": 1765000000,
  "exp": 1767592000
}
```
- **Lifetime:** `30d` (30 days).
- **Production Secret Rules:** `NODE_ENV=production` rejects missing `JWT_SECRET`, `< 32` characters, or placeholder values at startup (`initConfig()` in `server/config.ts`) and token verification (`getJwtSecret()` in `server/auth.ts`).
- **Known Dev-Mode Discrepancy:** In non-production when `JWT_SECRET` is unset, `server/auth.ts:21` falls back to `'chenlla_jwt_secret_key_2026_dev_safe_token_storage'` whereas `server/config.ts:32` defines `'chenlla_jwt_secret_key_2026'`. `auth.ts` uses its own `getJwtSecret()` directly. In production both read `process.env.JWT_SECRET`.

---

## 2. Token Revocation (`POST /api/auth/logout`)

Verified in `server/auth.ts:57-156`:
- Calling `POST /api/auth/logout` with `Authorization: Bearer <token>` computes `SHA-256(token)` and persists `{ tokenHash, expiresAt, revokedAt }` atomically to `$DATA_DIR/revoked_tokens.json` (while holding an in-memory `Map` pruned of expired entries).
- Both `requireAuth` and `optionalAuth` check `isTokenRevoked(token)` before verifying the JWT signature.
- If a revoked token is sent to a `requireAuth` endpoint, the server responds:
  - **Status:** `401 Unauthorized`
  - **Body:** `{ "error": "Token has been revoked. Please log in again." }`

---

## 3. Password Hashing & Reset Flow

- **Hashing:** `bcryptjs` (`bcrypt.hashSync(password, 10)` / `bcrypt.compareSync`). Minimum password length enforced by `/api/auth/register` and `/api/auth/reset-password` is `6` characters.
- **Forgot Password (`POST /api/auth/forgot-password`):**
  1. Rate-limited (`30 req / 60s` per IP).
  2. Always returns `200 { "success": true, "message": "If an account exists, a reset link has been dispatched." }` to prevent user enumeration.
  3. Generates a 32-byte random hex token, stores its SHA-256 hash in memory with a **30-minute TTL** (single-use, invalidates prior tokens for that email).
  4. **Important Limitation:** `server/emailService.ts` only uses `LocalDevEmailProvider` (in-memory outbox). External SMTP/SendGrid/Resend is not wired up, so reset emails are not delivered to real inboxes in staging/production unless an `EmailProvider` is added.
  5. *Legacy Client Note:* `src/services/api.ts:120` types `resetToken?: string` on the response, but the hardened backend intentionally never returns `resetToken`.

---

## 4. Authorization, RBAC & Account Restrictions

### Middleware Enforcement (`server/auth.ts:209-280`)
1. **`requireAuth`**:
   - No `Bearer ` header → `401 { "error": "Authentication required" }`
   - Revoked token → `401 { "error": "Token has been revoked. Please log in again." }`
   - Invalid/expired JWT → `401 { "error": "Invalid or expired token" }`
   - User missing in DB → `401 { "error": "User not found" }`
   - `user.status === 'suspended' && user.role !== 'admin'` → `403 { "error": "Your account has been suspended by administration", "suspended": true, "reason": "..." }`
2. **`optionalAuth`**:
   - Sets `req.user` only if token is valid, not revoked, user exists, and `(role === 'admin' || status !== 'suspended')`. Never blocks unauthenticated requests.
3. **`requireCreator`**: Allows `'creator'` or `'admin'`. Standard `'user'` receives `403 { "error": "Creator account required" }`. Users upgrade via `POST /api/auth/become-creator` (which promotes `role` to `'creator'` immediately).
4. **`requireAdmin`**: Allows `'admin'` only; otherwise `403 { "error": "Admin privileges required" }`.

### Fine-Grained Restrictions & Creator Strikes
- **Upload/Publish Block (`403`):** Checked on `POST /api/videos/upload` and `POST /api/videos/:id/publish` when `user.publishingSuspended === true` or `user.restrictions?.canUpload === false`.
- **Comment Block (`403`):** Checked on `POST /api/videos/:id/comments` when `user.restrictions?.canComment === false`.
- **Playlist Block (`403`):** Checked on `POST /api/playlists` when `user.restrictions?.canCreatePlaylists === false`.
- **Strikes:** 3 strikes auto-suspend channel publishing (`server/db.ts`).

---

## 5. Seeded Development Data Warning

When `chenlla_db.json` is initialized or loaded (`server/db.ts:208-260, 886-898`):
- `usr_admin` (`admin@chenlla.com`) has its `passwordHash` reset at every startup in JSON mode (`server/db.ts:886-898`).
- Demo accounts exist in seed data (`maya@chenlla.com`, `alex@chenlla.com`, `elena@chenlla.com`, `jordan@chenlla.com`).
- **Recommendation for Android:** Do **not** ship hardcoded admin or demo credentials inside production Android APK builds. Only allow optional QA demo quick-fill in `BuildConfig.DEBUG` if desired.

---

## 6. Web vs Native Android Token Persistence

| Concern | Existing Web Client (`src/services/api.ts`) | Required Native Android Client Behavior |
|---|---|---|
| Token Storage | `localStorage` (`chenlla_auth_token`) + cached user JSON (`chenlla_auth_user`) | **`EncryptedSharedPreferences`** (Jetpack Security) or **Encrypted Proto/Preferences DataStore** |
| Interceptor Header | `Authorization: Bearer <token>` on JSON requests | OkHttp `Interceptor` adding `Authorization: Bearer <token>` to API **and** authenticated media requests (private video stream / HLS) |
| Logout | Calls `POST /api/auth/logout`, clears local storage | Call `POST /api/auth/logout` (fire-and-forget safe), clear local encrypted token & cached `UserProfile` |
| `401` / `403 suspended` | Displays error message; App resets session if `/api/auth/me` fails | On `401`, clear token and navigate to Auth screen; on `403` with `suspended: true`, show suspension reason banner |
