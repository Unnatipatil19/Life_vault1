# LifeVault — Security Policy

- **Authentication**: Passwords hashed with `crypto.scryptSync` + 16-byte random per-user salt, verified via `crypto.timingSafeEqual`. Never return or log `password`, `passwordHash`, or `passwordSalt`.
- **Sessions**: HMAC-SHA256 signed opaque tokens (`sessionId.userId.sig`) validated against MongoDB `sessions` (checking expiry and revocation) and `users.status === 'active'`.
- **Password Recovery**: Single-use SHA-256 hashed reset tokens with 15-minute TTL; `/api/auth/forgot-password` always returns generic success to prevent user enumeration.
- **Authorization & Tenant Isolation**: Every repository query filters by `ownerId` from `req.auth.userId`. Role-gated routes (`/api/admin/*`, `/api/support/*`) use `requireRole(...)` and deny by default.
- **Time Capsule Protection**: Server UTC clock (`Date.now()`) is sole authority; pre-unlock access emits an `AuditEvent` (`denied`) without leaking letter, attachment metadata, or media URLs.
- **Media Security**: Files stored outside `public/` under opaque keys; validated via MIME allowlist + magic-byte signature (`JPEG`, `PNG`, `WebP`) + path traversal check (`path.resolve` prefix check). Served only via `/api/media/:id` with Bearer auth or short-lived (15 min) HMAC-signed URLs + `Cache-Control: private, no-store` for capsule media and `X-Content-Type-Options: nosniff`.
- **HTTP Hardening & Rate Limiting**: `x-powered-by` disabled, security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Strict-Transport-Security` in prod), strict JSON body size limit (`1mb`), per-IP rate limits on auth/recovery/upload endpoints.
- **Privacy & Logging Minimization**: Structured JSON logs include `correlationId`, method, path, status, duration, and pseudonymous `userId`; never log passwords, tokens, secrets, memory bodies, capsule letters, or raw search queries.
