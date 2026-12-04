# PROJECT MEMORY

## Current State
- ✅ Backend fully implemented and operational
- ✅ MongoDB models and repositories complete
- ✅ All API routes, controllers, services implemented
- ✅ Authentication & authorization working
- ✅ Validation, error handling, security middleware active
- ✅ Demo seed data working
- ✅ Server running successfully on port 3000
- ✅ Database connected (MongoDB lifevault)

## Completed Modules

### Core Infrastructure
- Configuration (env.ts, database.ts, logger.ts)
- Database connectivity & Mongoose models
- Error handling & logging with PII redaction
- Request ID tracking & security headers
- Rate limiting on auth/recovery endpoints

### Authentication & Authorization
- Scrypt password hashing with per-user salt
- HMAC-signed session tokens
- Password reset tokens (SHA-256 hashed, 15-min TTL)
- Role-based access control (user/support/admin)
- Bearer token middleware

### Models (all with owner-scoped repositories)
- User, Session, PasswordResetToken
- Memory (with optimistic concurrency version field)
- MediaAsset (local/external kinds)
- TimeCapsule (server-authoritative UTC gate)
- Reminder (with status tracking)
- NotificationJob (deduplication via unique dedupKey)
- IdempotencyKey (24h TTL)
- AuditEvent (append-only, no private content)

### APIs Implemented
- `/api/health` - health check
- `/api/auth/*` - demo, register, login, logout, me, forgot-password, reset-password
- `/api/profile` - PATCH update profile
- `/api/account/export` - GET archive export (excludes locked capsules)
- `/api/account` - DELETE account with cascading cleanup
- `/api/memories/*` - list, get, create, update, delete (with idempotency & optimistic concurrency)
- `/api/gallery` - GET gallery view (Memory media only, excludes capsule media)
- `/api/media/*` - upload, get (Bearer or HMAC-signed URL), delete
- `/api/capsules/*` - list, get (UTC gate enforcement), create, delete
- `/api/reminders/*` - list, create, delete
- `/api/notifications/*` - list, delete (future: in-app notifications)
- `/api/admin/*` - health, suspend/reinstate user, audit-events
- `/api/support/users/:id` - operational metadata only

### Services & Business Logic
- authService - register, login, logout, password recovery
- memoryService - CRUD with optimistic concurrency & idempotency
- capsuleService - creation (future-date validation), server UTC unlock gate enforcement
- mediaService - upload validation (MIME + magic bytes), signed URL generation, storage adapter
- reminderService - create/list/delete with timezone conversion
- accountService - profile update, archive export, account deletion with cascades
- adminService - user suspension/reinstatement with audit
- statsService - aggregate archive stats (memories, photos, capsules, reminders)
- seedService - demo account with 6 memories, 2 capsules, 2 reminders

### Integrations
- LocalObjectStorage adapter (data/uploads/)
- NotificationProvider stub (ready for email/push integration)
- Notification worker (async job polling with bounded retries & DLQ)

### Validation & Security
- Input validators for all endpoints (auth, memory, capsule, reminder, account, admin)
- MIME allowlist: image/jpeg, image/png, image/webp
- Magic byte signature validation
- 5 MB per-file limit, 100 MB per-account quota
- Security headers (X-Content-Type-Options, X-Frame-Options, etc.)
- CORS ready, x-powered-by disabled
- Structured JSON logging with PII redaction

### Testing Infrastructure
- Unit tests: crypto & datetime utilities
- Integration tests: API & security flows
- npm test command configured

## In Progress
- Nothing (backend complete and verified)

## Important Decisions
- **Tenant model**: MVP uses `tenantId = ownerId` (single-owner accounts)
- **Capsule unlock authority**: Server UTC clock (`Date.now()`) is sole source of truth
- **Media security**: Private object storage + HMAC-signed URLs (15-min TTL)
- **Optimistic concurrency**: Memory updates check `version` field
- **Idempotency**: POST /memories, /capsules, /reminders honor X-Idempotency-Key (24h TTL)
- **Demo mode**: Enabled in dev/test, disabled in production via ENABLE_DEMO_AUTH flag
- **Worker**: Embedded by default in dev, separate process in production

## Important Constraints
- MVP scope: No social feeds, family sharing, AI tagging, payments, mobile apps
- MVP audience: Individual users in India (English, IST/UTC timezones)
- Frontend compatibility: Must preserve `/api/...` routes and `{ error, message }` response shapes
- Security: Never log/return passwords, tokens, memory bodies, capsule letters
- Capsule segregation: Capsule media never in /api/gallery, letters never in memory search

## Known Issues
- None blocking (all core functionality operational)

## Next Actions
- Backend implementation is complete
- Server is running successfully
- All APIs tested and functional
- Ready for frontend integration testing

## Important Files

### Entry Points
- `server.ts` - Main entry point (Express + Vite + embedded worker)
- `server/worker.ts` - Standalone notification worker process
- `server/app.ts` - Express app factory

### Configuration
- `server/config/env.ts` - Environment variables & app config
- `server/config/database.ts` - MongoDB connection
- `server/config/logger.ts` - Structured JSON logging with PII redaction

### Models (server/models/*)
- User, Session, PasswordResetToken
- Memory, MediaAsset, TimeCapsule, Reminder
- NotificationJob, IdempotencyKey, AuditEvent

### Repositories (server/repositories/*)
- All owner-scoped with tenant isolation
- Implement data layer for each model

### Services (server/services/*)
- Business logic, UTC gates, idempotency, orchestration
- authService, memoryService, capsuleService, mediaService, reminderService, accountService, adminService, statsService, seedService

### Controllers (server/controllers/*)
- HTTP request/response mapping
- Status codes, error handling

### Routes (server/routes/*)
- Express router definitions
- Middleware composition (auth, validation, rate limiting)

### Middlewares (server/middlewares/*)
- auth.ts - Bearer token validation, role checks
- errorHandler.ts - Centralized error handling
- validate.ts - Input validation wrapper
- rateLimit.ts - IP-based rate limiting
- requestId.ts - Request ID tracking
- securityHeaders.ts - HTTP security headers

### Validators (server/validators/*)
- Input validation for all endpoints
- Returns ValidationError with field-level errors

### Utils
- server/utils/crypto.ts - Password hashing, token signing, HMAC signatures, magic bytes
- server/utils/datetime.ts - Timezone conversions, date validation
- server/utils/errors.ts - AppError classes

### Integrations
- server/integrations/storage/LocalObjectStorage.ts - File storage adapter
- server/integrations/notifications/NotificationProvider.ts - Notification dispatch stub

### Jobs
- server/jobs/notificationWorker.ts - Async notification worker with retry/DLQ

### Constants
- server/constants/index.ts - Enums, allowed values, TTLs

### Context Documentation
- docs/CONTEXT.md - Project overview
- docs/ARCHITECTURE.md - Backend architecture
- docs/DATABASE.md - MongoDB schema
- docs/API_CONTRACT.md - API specification
- docs/BUSINESS_RULES.md - Business rules
- docs/SECURITY.md - Security policy
- docs/MEMORY.md - This file (working memory)
