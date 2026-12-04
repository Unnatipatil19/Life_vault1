# LifeVault

A private, personal memory archive combining a digital diary, chronological timeline, searchable media gallery, important-date reminders, and server-enforced future Time Capsules.

## Tech Stack
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4
- **Backend**: Node.js, Express 4, TypeScript (`tsx`), Modular Monolith + Async Worker
- **Database**: MongoDB + Mongoose ODM
- **Storage**: Private local object storage adapter (`data/uploads/<ownerId>/`) served through signed/authenticated `/api/media/:id`

## Requirements
- Node.js 22+
- MongoDB 7+ (running locally or via `MONGODB_URI`)

## Setup & Local Development
1. Install dependencies:
   `npm install`
2. Copy environment template and configure values:
   `cp .env.example .env` (set `MONGODB_URI`, `SESSION_SECRET`, and optionally `GEMINI_API_KEY`)
3. Start API + Vite dev server:
   `npm run dev`
4. Optional standalone notification worker (when `RUN_EMBEDDED_WORKER=false`):
   `npm run worker`

## Testing & Verification
- Typecheck: `npm run lint`
- Unit & integration tests: `npm test`
- Production build: `npm run build`
- Start production server: `npm start`

## Project Structure
- `server.ts` — HTTP server bootstrap (MongoDB, Express, Vite/static, embedded worker)
- `server/` — Modular backend (`config`, `constants`, `models`, `repositories`, `services`, `controllers`, `routes`, `middlewares`, `validators`, `integrations`, `jobs`, `utils`, `app.ts`, `worker.ts`)
- `src/` — React SPA frontend
- `tests/` — Unit and MongoDB-backed integration/security tests
- `docs/` — Architecture, requirements, API contract, database, security, and operational docs (`docs/CONTEXT.md`, `docs/API_CONTRACT.md`, `docs/DEPLOYMENT.md`)
