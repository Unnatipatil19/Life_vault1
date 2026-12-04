# LifeVault — Testing Strategy

## Test Runner & Isolation
- Uses Node's built-in `node:test` + `node:assert/strict` (zero extra test-runner bloat) or `tsx --test` against an isolated MongoDB instance (`MONGODB_URI_TEST` or `mongodb-memory-server` / ephemeral local test DB).
- Storage writes in tests use a temporary directory cleaned up after each suite.

## Required Coverage (PRD + Architecture `ARCH-01`..`ARCH-09`)
1. **Authentication & Session Lifecycle**: Register, duplicate email non-enumeration (`409` safe message), login, invalid login, rate limiting, logout token invalidation, expired session rejection, password reset token single-use & expiry.
2. **Cross-Tenant Isolation (`ARCH-01`, `ARCH-02`)**: User A cannot read, update, or delete User B's memories, capsules, reminders, or media; client-supplied `ownerId` is ignored.
3. **Time Capsule UTC Gate (`ARCH-03`, `ARCH-04`)**:
   - Rejects past/current unlock instants at creation.
   - Pre-unlock `GET /api/capsules` omits `letter` and media URLs.
   - Pre-unlock `GET /api/capsules/:id` returns `403 CAPSULE_LOCKED` and emits `AuditEvent`.
   - Pre-unlock `GET /api/media/:id` (Bearer or signed URL) returns `403 CAPSULE_LOCKED`.
   - At/after `unlockAtUtc`, `GET /api/capsules/:id` and media succeed regardless of scheduler state.
4. **Signed Media Security (`ARCH-06`)**: Tampered, wrong-user, or expired media signatures are rejected (`403`). Invalid MIME/magic bytes rejected (`400`).
5. **Memory Concurrency & Idempotency**: `X-Idempotency-Key` deduplicates retries; stale `version` on `PUT /api/memories/:id` returns `409 VERSION_CONFLICT`.
6. **Worker & Notification Deduplication (`ARCH-05`, `ARCH-07`)**: Due reminders and unlocked capsules create at most one `NotificationJob` per `(sourceType, sourceId, channel)`; provider failures retry with backoff and move to `dead_letter` after `maxAttempts`.
7. **Admin/Support RBAC (`ARCH-09`)**: Regular user denied `/api/admin/*` and `/api/support/*`; suspension revokes active sessions and logs `AuditEvent`; support endpoints never expose memory or capsule bodies.
