# LifeVault — Backend Requirements

Derived from `LifeVault_Product_Requirements_Document_46fb87a1.pdf` (v1.0) and existing frontend (`src/lib/api.ts`).

| ID | Description | Source | Priority | Backend Impact | Status |
|---|---|---|---|---|---|
| REQ-001 | Register account with unique email and password; never store/log plaintext passwords | FR-AUTH-01, NFR-SEC-01 | P0 | `POST /api/auth/register`, User model, scrypt hashing, rate limit | Completed |
| REQ-002 | Authenticate existing user without enumerating account existence; rate-limit attempts | FR-AUTH-02, NFR-SEC-04 | P0 | `POST /api/auth/login`, rate limiter, audit log | Completed |
| REQ-003 | Sign out and invalidate active session; enforce session expiry | FR-AUTH-03, FR-AUTH-05 | P0 | `POST /api/auth/logout`, `GET /api/auth/me`, Session collection | Completed |
| REQ-004 | Password recovery via single-use expiring token with non-enumerating response | FR-AUTH-04 | P1 | `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, PasswordResetToken | Completed |
| REQ-005 | Owner-scoped profile view/update, timezone (`Asia/Kolkata`, `UTC`), and notification preferences | FR-USER-01..03 | P0/P1 | `PATCH /api/profile`, preference validation | Completed |
| REQ-006 | Export personal archive JSON and delete account with explicit confirmation | FR-USER-04, FR-DATA-01..03 | P1 | `GET /api/account/export`, `DELETE /api/account`, cascade media/record cleanup | Completed |
| REQ-007 | Owner-scoped Memory CRUD with categories, optional date/location, and optimistic version conflict detection | FR-MEM-01..07 | P0 | `/api/memories*`, Memory model, `version` concurrency check, idempotency | Completed |
| REQ-008 | Validated image uploads (JPEG/PNG/WebP, magic-byte check, <=5 MB) and access-controlled media delivery | FR-MEDIA-01, 03..05 | P0 | `POST /api/media/upload`, `GET /api/media/:id`, `DELETE /api/media/:id`, StorageAdapter | Completed |
| REQ-009 | Personal dashboard stats, chronological timeline (undated last), gallery, and owner-scoped search/filters/pagination | FR-DASH-01, FR-TIME-01, FR-GAL-01, FR-SEARCH-01..03 | P0/P1 | `/api/memories`, `/api/gallery`, `ArchiveStats`, pagination/filters | Completed |
| REQ-010 | Time Capsule creation with future UTC instant validation and idempotency key deduplication | FR-CAP-01, 05, 07 | P0 | `POST /api/capsules`, `IdempotencyKey` model, timezone conversion | Completed |
| REQ-011 | Strict backend UTC unlock gate on capsule read and capsule media; never leak locked content | FR-CAP-03, 04, 06, NFR-SEC-05 | P0 | `GET /api/capsules`, `GET /api/capsules/:id`, `GET /api/media/:id` | Completed |
| REQ-012 | Capsule media attachments and pre-unlock capsule deletion | FR-CAP-02, 09 | P1 | `POST /api/media/upload` (`parentType=capsule`), `DELETE /api/capsules/:id` | Completed |
| REQ-013 | Capsule unlock notification and important-date / anniversary reminders with durable async dispatch | FR-CAP-08, FR-NOTIF-01..03 | P1 | `/api/reminders*`, `NotificationJob` queue, Worker with bounded retry & DLQ | Completed |
| REQ-014 | Admin operations: service health, metrics, audited account suspension/reinstatement, limited support metadata | FR-ADM-01, 02, FR-SUP-01 | P1 | `/api/admin/*`, `/api/support/*`, role middleware, `AuditEvent` | Completed |
| REQ-015 | Operational logging (correlation IDs, zero sensitive content/secrets) and backup/restore procedure | FR-OPS-01, 02, NFR-PRIV-03 | P0 | Logger middleware, `AuditEvent`, backup/restore docs & scripts | Completed |
| REQ-016 | Demo login endpoint preserved for AI Studio frontend evaluation (`POST /api/auth/demo`) | ASSUMPTION (Frontend) | P0 | `POST /api/auth/demo` gated/seeded for non-prod or demo user | Completed |
