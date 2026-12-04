# LifeVault — Architecture Decision Log

## DEC-001
- **Decision**: Use MongoDB with Mongoose ODM as primary persistence, replacing the flat JSON `server/store.ts` prototype.
- **Why**: Explicit requirement in PRD (Section 8.1, 8.4) and Architecture PDF (Section 5). Provides atomic updates, unique/TTL indexes, optimistic concurrency, and durable job queues.
- **Alternatives considered**: Keeping JSON file store (not production-safe), PostgreSQL (contradicts PRD/Architecture).
- **Impact**: All repositories target Mongoose models; tests use `mongodb-memory-server` or isolated test DBs.
- **Date**: 2026-12-04

## DEC-002
- **Decision**: Preserve `/api/...` route paths and `{ error, message }` fields alongside `{ success: false, code }` in error responses.
- **Why**: Existing React frontend (`src/lib/api.ts`) calls `/api/...` and inspects `data.error` and `data.message`. Preserving this avoids breaking frontend compatibility while aligning with standard error structure.
- **Alternatives considered**: Switching exclusively to `/api/v1/...` (would require rewriting frontend API client).
- **Impact**: Routes mounted at `/api`; error middleware emits both `error` and `code`.
- **Date**: 2026-12-04

## DEC-003
- **Decision**: Use HMAC-signed opaque session tokens (`<sessionId>.<userId>.<sig>`) backed by MongoDB `sessions` collection with `Authorization: Bearer` header.
- **Why**: Frontend `src/lib/api.ts` sends `Bearer` tokens, and DB-backed sessions allow immediate server-side revocation (`logout`, account suspension, account deletion) and TTL expiry (`FR-AUTH-03`, `FR-AUTH-05`).
- **Alternatives considered**: Stateless JWT (harder to revoke immediately on logout/suspension without a blocklist).
- **Impact**: `requireAuth` validates signature + active non-expired DB session + active user status on every request.
- **Date**: 2026-12-04

## DEC-004
- **Decision**: Implement `PrivateStorageAdapter` interface with `LocalObjectStorage` (filesystem under `data/uploads/<ownerId>/`) as the default adapter, served strictly through signed/authenticated `/api/media/:id`.
- **Why**: PRD OQ-03 leaves cloud object storage vendor unselected. An adapter cleanly isolates storage I/O so S3/GCS/R2 can be plugged in without changing business logic.
- **Alternatives considered**: Storing binary blobs in MongoDB GridFS (Architecture PDF explicitly mandates binaries outside MongoDB).
- **Impact**: `MediaService` depends on `StorageAdapter`; files are never placed in `public/`.
- **Date**: 2026-12-04

## DEC-005
- **Decision**: Implement a MongoDB-backed durable `NotificationJob` queue processed by `server/worker.ts` (and optionally ticked in dev) with a `NotificationProvider` interface.
- **Why**: PRD OQ-09 leaves email provider unselected; Architecture PDF requires durable queue + idempotency + bounded retry + DLQ without adding Redis/BullMQ infrastructure unless justified.
- **Alternatives considered**: Redis + BullMQ (unnecessary external dependency for MVP baseline per Architecture PDF Section 5).
- **Impact**: Reminders and capsule unlock notifications are enqueued with unique `dedupKey`, retried up to 3 times with backoff, and moved to `dead_letter` on exhaustion.
- **Date**: 2026-12-04

## DEC-006
- **Decision**: Keep backend modules inside `server/` (`config`, `models`, `repositories`, `services`, `controllers`, `routes`, `middlewares`, `validators`, `integrations`, `jobs`, `utils`, `constants`) with `server.ts` as root entrypoint.
- **Why**: Adapts to existing repository layout (`package.json` runs `tsx server.ts` and Vite serves from root `src/`).
- **Alternatives considered**: Moving everything into a `backend/` subfolder (would require changing Vite/TS paths and scripts unnecessarily).
- **Impact**: Clean separation of concerns while keeping `npm run dev` / `npm run build` working out of the box.
- **Date**: 2026-12-04

## DEC-007
- **Decision**: Retain `POST /api/auth/demo` only when `ENABLE_DEMO_AUTH=true` (default `true` in non-production, `false` in production) and seed the demo account idempotently on boot when enabled.
- **Why**: Existing AI Studio frontend auto-attempts `api.demoLogin()` on first mount. Gating by environment keeps local evaluation seamless while preventing unintended demo access in production.
- **Alternatives considered**: Removing `/api/auth/demo` (breaks initial AI Studio UX).
- **Impact**: Configurable via `ENABLE_DEMO_AUTH` env var.
- **Date**: 2026-12-04

## DEC-008
- **Decision**: Enforce string IDs (`usr_...`, `mem_...`, `cap_...`, `med_...`, `rem_...`) as Mongoose `_id` and map `_id` -> `id` in repository serialization.
- **Why**: Preserves exact ID shapes expected by frontend (`types.ts`, `SettingsView.tsx` export filename) and seed data.
- **Alternatives considered**: MongoDB `ObjectId` (would alter ID formats and require extra mapping).
- **Impact**: Clean string `_id` primary keys across all collections.
- **Date**: 2026-12-04
