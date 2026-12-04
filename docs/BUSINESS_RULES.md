# LifeVault — Business Rules

All business rules are enforced server-side in Services and Repositories.

- **BR-001 (Private by Default / Tenant Isolation)**: Every Memory, MediaAsset, TimeCapsule, and Reminder belongs to exactly one `ownerId` derived from the authenticated session (`req.auth.userId`). Client-supplied `ownerId` or `tenantId` fields are ignored or rejected.
- **BR-002 (Active Account Gate)**: Suspended or `deletion_pending` accounts cannot authenticate or access protected resources; suspending an account immediately revokes all active sessions.
- **BR-003 (Capsule Future Creation Rule)**: A Time Capsule's `unlockAtUtc` (converted from `unlockDate`, `unlockTime`, and `IST`/`UTC`) must be strictly greater than current server UTC time (`Date.now()`) at creation.
- **BR-004 (Capsule Server-Authoritative UTC Gate)**: Before `Date.now() >= capsule.unlockAtUtc`, `GET /api/capsules` never returns `letter` or attachment metadata, `GET /api/capsules/:id` returns `403 CAPSULE_LOCKED`, `GET /api/media/:id` for capsule media returns `403 CAPSULE_LOCKED`, and `/api/account/export` excludes locked capsule letters and media. Scheduler state never overrides server UTC time.
- **BR-005 (Capsule Segregation from Search & Gallery)**: Time Capsule media never appears in `/api/gallery`, and capsule letters never appear in `/api/memories` search results.
- **BR-006 (Optimistic Concurrency on Memory Edit)**: `PUT /api/memories/:id` checks `version` when supplied; if stale, returns `409 VERSION_CONFLICT` with the current record rather than silently overwriting.
- **BR-007 (Media Ownership & Lifecycle)**: Uploaded media must pass MIME allowlist (`image/jpeg`, `image/png`, `image/webp`), magic-byte verification, <= 5 MB per file, and per-account storage quota (`100 MB` default). Deleting a Memory, Capsule, or Account cascades deletion to its MediaAssets and underlying files.
- **BR-008 (Idempotent Creation & Deletion)**: `POST /api/memories`, `POST /api/capsules`, and `POST /api/reminders` honor `X-Idempotency-Key` scoped to `(ownerId, endpoint, key)`. `DELETE` endpoints are idempotent.
- **BR-009 (Notification Preferences & Deduplication)**: Disabled user notification preferences suppress non-essential dispatches. At most one logical notification is sent per `(sourceType, sourceId, channel)` via unique `dedupKey`.
- **BR-010 (Least Privilege for Admin/Support)**: `support` and `admin` roles can view operational health, audit events, and non-content account metadata, and `admin` can suspend/reinstate accounts with a mandatory reason. Routine admin/support endpoints never expose memory text, capsule letters, or private media.
