# LifeVault — Deployment & Operations

## Environment Variables (see `.env.example`)
- `NODE_ENV`: `development` | `test` | `production`
- `PORT`: HTTP port (default `3000`)
- `MONGODB_URI`: MongoDB connection string (e.g. `mongodb://127.0.0.1:27017/lifevault`)
- `SESSION_SECRET`: >= 32-char secret for HMAC session & media URL signing (required in production)
- `ENABLE_DEMO_AUTH`: `'true'` in local/dev for AI Studio demo login, `'false'` in production
- `UPLOADS_DIR`: Private local storage directory (default `./data/uploads`)
- `MAX_UPLOAD_BYTES`: Max file upload size in bytes (default `5242880`)
- `ACCOUNT_STORAGE_QUOTA_BYTES`: Per-account media quota (default `104857600`, 100 MB)
- `RUN_EMBEDDED_WORKER`: `'true'` in single-process dev; `'false'` in production when running separate worker
- `WORKER_POLL_INTERVAL_MS`: Worker poll interval (default `15000`)
- `TRUST_PROXY`: `'true'` behind reverse proxy/load balancer

## Commands
- `npm install` — install dependencies
- `npm run dev` — start Express API + Vite dev server
- `npm run build` — build React frontend to `dist/`
- `npm start` — run production API server (serves `dist/` + `/api/*`)
- `npm run worker` — run standalone async reminder/notification worker
- `npm test` — run automated backend unit & integration tests
- `npm run lint` — TypeScript typecheck (`tsc --noEmit`)

## Health Checks & Monitoring
- `GET /api/health` returns `{ ok, dbConnected, serverTimeUtc }` (returns `503` if MongoDB is disconnected).
- `GET /api/admin/health` (admin-only) reports DB latency, active sessions, notification queue counts (`queued`, `failed`, `dead_letter`), and recent error counts.

## Backup & Restore Runbook (FR-OPS-02 / ARCH-08)
1. **Database Backup**: `mongodump --uri="$MONGODB_URI" --archive=lifevault-backup-$(date +%F).gz --gzip` (daily automated cron).
2. **Media Backup**: Sync private `UPLOADS_DIR` (or object storage bucket with versioning) alongside DB snapshot.
3. **Restore Drill**: Restore archive into staging DB (`mongorestore --gzip --archive=...`), sync media directory, run `GET /api/health` and verify `MediaAsset` file existence reconciliation.
