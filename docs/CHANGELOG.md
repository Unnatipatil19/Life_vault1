# LifeVault — Changelog

## [2026-12-04]
### Added
- Created `/docs` persistent AI context system (`CONTEXT.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`, `DATABASE.md`, `DECISIONS.md`, `BUSINESS_RULES.md`, `SECURITY.md`, `ERROR_HANDLING.md`, `VALIDATION.md`, `TESTING.md`, `DEPLOYMENT.md`, `CHANGELOG.md`, `TODO.md`).
- Implemented modular MongoDB/Mongoose backend under `server/` (`config`, `constants`, `models`, `repositories`, `services`, `controllers`, `routes`, `middlewares`, `validators`, `integrations`, `jobs`, `utils`, `app.ts`, `worker.ts`).
- Added password recovery endpoints (`/api/auth/forgot-password`, `/api/auth/reset-password`), in-app notification endpoints (`/api/notifications`), and role-gated Admin/Support endpoints (`/api/admin/*`, `/api/support/*`).
- Added durable `NotificationJob` worker with idempotent deduplication, preference suppression, bounded exponential retries, and `dead_letter` queue handling.
- Added unit and integration test suite (`tests/unit/cryptoAndDatetime.test.ts`, `tests/integration/apiAndSecurity.test.ts`) covering `ARCH-01`..`ARCH-07` and `ARCH-09`.

### Changed
- Migrated `server.ts` from flat-file `server/store.ts` to MongoDB/Mongoose modular monolith while preserving all existing `/api/*` frontend contracts.
- Updated `.env.example` and `README.md` with MongoDB, security, storage, and worker configuration.

### Removed
- Removed legacy flat-file prototype `server/store.ts`.
