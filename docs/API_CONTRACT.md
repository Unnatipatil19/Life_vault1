# LifeVault — API Contract

Base prefix: `/api` (preserved for compatibility with `src/lib/api.ts`).
All protected routes require `Authorization: Bearer <token>`.

## Health & Auth
- `GET /api/health` (Public) → `200 { ok: true, dbConnected: boolean, serverTimeUtc }`
- `POST /api/auth/demo` (Public, dev/demo-enabled) → `200 AuthResponse`
- `POST /api/auth/register` (Public, rate-limited)
  - Body: `{ name, email, password }` → `201 AuthResponse` | `400/409`
- `POST /api/auth/login` (Public, rate-limited)
  - Body: `{ email, password }` → `200 AuthResponse` | `401`
- `POST /api/auth/logout` (Auth) → `200 { ok: true }`
- `GET /api/auth/me` (Auth) → `200 { user, stats, serverTimeUtc }`
- `POST /api/auth/forgot-password` (Public, rate-limited)
  - Body: `{ email }` → `200 { ok: true, message }` (non-enumerating)
- `POST /api/auth/reset-password` (Public, rate-limited)
  - Body: `{ token, newPassword }` → `200 { ok: true }` | `400`

## Profile & Account Lifecycle
- `PATCH /api/profile` (Auth)
  - Body: partial `{ name, timezone, language, theme, notifyEmailReminders, notifyCapsuleUnlock, autoAnniversaryReminders }`
  - Response: `200 { user }`
- `GET /api/account/export` (Auth) → `200 JSON attachment` (never includes locked capsule letters/media)
- `DELETE /api/account` (Auth)
  - Body: `{ confirm: true }` → `200 { ok: true }`

## Memories & Gallery
- `GET /api/memories` (Auth)
  - Query: `?category=&year=&q=&from=&to=&location=&page=&limit=` (all optional; backward compatible returning `{ memories, stats, pagination }`)
- `GET /api/memories/:id` (Auth, owner) → `200 { memory }` | `404`
- `POST /api/memories` (Auth, `X-Idempotency-Key` optional)
  - Body: `{ title, story?, eventDate?, location?, category? }` → `201 { memory, stats }` (or `200` if deduplicated)
- `PUT /api/memories/:id` (Auth, owner)
  - Body: `{ title, story?, eventDate?, location?, category?, version? }` → `200 { memory, stats }` | `409 { error: 'VERSION_CONFLICT', current }` | `404`
- `DELETE /api/memories/:id` (Auth, owner, idempotent) → `200 { ok: true, stats }`
- `GET /api/gallery` (Auth)
  - Query: `?q=&page=&limit=` → `200 { items, stats, pagination }`

## Media
- `POST /api/media/upload` (Auth, multipart `file`, `parentType: 'memory'|'capsule'`, `parentId`, `alt?`)
  - Validates JPEG/PNG/WebP magic bytes and `<= 5 MB` (plus per-account quota) → `201 { media, stats }`
- `GET /api/media/:id` (Signed query `uid, exp, sig` OR Bearer Auth)
  - Verifies owner + parent capsule unlock gate → `200` binary stream (or `302` for seeded external demo asset) | `403/404`
- `DELETE /api/media/:id` (Auth, owner) → `200 { ok: true, stats }`

## Time Capsules
- `GET /api/capsules` (Auth) → `200 { capsules: CapsuleSummary[], serverTimeUtc }` (no `letter` or `media` returned)
- `GET /api/capsules/:id` (Auth, owner)
  - Before `unlockAtUtc`: `403 { error: 'CAPSULE_LOCKED', unlockAtUtc, serverTimeUtc, message }`
  - At/after `unlockAtUtc`: `200 { capsule: UnlockedCapsuleDetail, serverTimeUtc }`
- `POST /api/capsules` (Auth, `X-Idempotency-Key` optional)
  - Body: `{ title, letter, unlockDate, unlockTime?, timezone? }` → `201 { capsule, stats }` (or `200` if deduplicated)
- `DELETE /api/capsules/:id` (Auth, owner, idempotent) → `200 { ok: true, stats }`

## Reminders & In-App Notifications
- `GET /api/reminders` (Auth) → `200 { reminders }`
- `POST /api/reminders` (Auth, `X-Idempotency-Key` optional)
  - Body: `{ title, date, time?, timezone?, channel?, linkedMemoryId?, isAnniversary? }` → `201 { reminder, stats }`
- `DELETE /api/reminders/:id` (Auth, owner) → `200 { ok: true, stats }`
- `GET /api/notifications` (Auth) → `200 { notifications }`
- `DELETE /api/notifications/:id` (Auth, owner) → `200 { ok: true }`

## Admin & Support (Role-gated, Audited)
- `GET /api/admin/health` (`admin` role) → `200` service metrics, queue stats, recent error counts (no private memory/capsule content)
- `POST /api/admin/users/:id/suspend` (`admin` role) → Body `{ reason }` → suspends user, revokes sessions, writes `AuditEvent`
- `POST /api/admin/users/:id/reinstate` (`admin` role) → Body `{ reason }` → reinstates user, writes `AuditEvent`
- `GET /api/admin/audit-events` (`admin` role) → paginated non-content audit trail
- `GET /api/support/users/:id` (`support` or `admin` role) → limited operational metadata only (never memories, letters, or media)
