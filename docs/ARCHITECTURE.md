# LifeVault — Backend Architecture

Derived from `LifeVault_Production_SaaS_Architecture_92ba28f7.pdf` (v1.0).

## Architectural Style
- **Tenant-Aware Modular Monolith + Async Worker Process**
- **Tenant Boundary (MVP)**: One individual account = one tenant (`tenantId = ownerId = user._id`). No organization workspaces or family sharing in MVP.
- **Security Invariant**: Client-supplied `ownerId`, `tenantId`, or `role` values never establish authority; identity is derived strictly from the validated session token.

## Layer Topology
```text
React SPA (src/)
   ↓ HTTPS REST (/api/*)
Express API Bootstrap (server/app.ts)
   ↓ Request ID + Security Headers + Rate Limiter + Error Handler
Routes (server/routes/*)
   ↓ Auth & Role Middleware + Input Validators
Controllers (server/controllers/*)
   ↓ Request/Response mapping & HTTP status codes
Services (server/services/*)
   ↓ Business rules, UTC gates, idempotency, orchestration
Repositories (server/repositories/*)
   ↓ Owner/Tenant-scoped queries ONLY
Mongoose Models (server/models/*) → MongoDB
   ↘ StorageAdapter (server/integrations/storage/*) → Private Object Storage (data/uploads/ locally)
   ↘ NotificationProvider (server/integrations/notifications/*) ← Async Worker (server/worker.ts)
```

## Key Data Flows
1. **Memory Create / Retrieve**: Client → Express → Auth Middleware (`req.auth.userId`) → Memory Controller → Memory Service (idempotency check) → Memory Repository (`{ ownerId, ... }`) → MongoDB.
2. **Media Upload & Private Delivery**:
   - Upload: Multer memory buffer → MIME & magic-byte signature validation → parent ownership verification → StorageAdapter (`<ownerId>/<uuid>.<ext>`) → MediaAsset metadata in MongoDB.
   - Delivery: `GET /api/media/:id` verifies either short-lived HMAC signed URL (`uid`, `exp`, `sig`) or Bearer session → checks `MediaAsset.ownerId` → if `parentType === 'capsule'`, checks `Date.now() >= capsule.unlockAtUtc` → streams binary with `Cache-Control: private`.
3. **Time Capsule Lock & Unlock**:
   - Creation converts `(unlockDate, unlockTime, IST|UTC)` to unambiguous UTC timestamp and rejects `unlockAtUtc <= now`.
   - Read (`GET /api/capsules/:id`) and media delivery check `Date.now() >= unlockAtUtc` at read time. Scheduler/worker only sends notifications and never alters unlock authorization truth.
4. **Reminder & Notification Dispatch**:
   - Reminder stored in MongoDB → Worker polls due reminders and newly unlocked capsules → enqueues idempotent `NotificationJob` (unique `dedupKey`) → dispatches via `NotificationProvider` → records `NotificationDelivery` outcome, retries with exponential backoff, moves exhausted jobs to `dead_letter` (DLQ).

## Deployment & Runtime
- **Dev**: `tsx server.ts` runs Express API + Vite dev middleware on port 3000, with optional in-process worker or separate `npm run worker` (`tsx server/worker.ts`).
- **Production**: Express serves built `dist/` + `/api/*`; `server/worker.ts` runs as a separate worker process sharing MongoDB.
