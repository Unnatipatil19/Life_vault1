# LifeVault — Deployment Guide

## Project Structure
```
lifevault/
├── server/           # Backend source code
├── src/              # Frontend source code  
├── server.ts         # Main entry point (Express + Vite + Worker)
├── package.json      # Dependencies & scripts
├── dist/             # Built frontend (after npm run build)
└── data/uploads/     # Local media storage
```

## Important Notes
- **There is NO "backend" folder** — the root directory contains both frontend and backend
- Backend code is in `server/` directory
- Entry point is `server.ts` at the root level
- Production build serves compiled frontend from `dist/` directory

---

## Deployment Configuration

### Root Directory
**Set to:** `.` (current directory) or leave blank  
**NOT:** `backend` (this directory doesn't exist)

### Build Command
```bash
npm install && npm run build
```

This:
1. Installs dependencies
2. Runs TypeScript type checking
3. Builds React frontend into `dist/`

### Start Command
```bash
npm start
```

This runs: `tsx server.ts`

---

## Environment Variables (Production)

### Required
```bash
NODE_ENV=production
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/lifevault?retryWrites=true&w=majority
SESSION_SECRET=GENERATE_A_SECURE_RANDOM_STRING_MIN_32_CHARACTERS
```

### Optional (with defaults)
```bash
PORT=3000
TRUST_PROXY=true
ENABLE_DEMO_AUTH=false
UPLOADS_DIR=./data/uploads
MAX_UPLOAD_BYTES=5242880
ACCOUNT_STORAGE_QUOTA_BYTES=104857600
RUN_EMBEDDED_WORKER=false
WORKER_POLL_INTERVAL_MS=15000
```

### Security Notes
- **Never commit `.env`** to version control
- Generate `SESSION_SECRET` with: `openssl rand -hex 32` or `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- Set `TRUST_PROXY=true` when behind reverse proxy (Render, Railway, AWS ALB, Cloudflare)

---

## MongoDB Setup

### MongoDB Atlas (Recommended)
1. Create free cluster at [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas)
2. Create database user with password
3. Whitelist deployment service IP (or `0.0.0.0/0` for testing)
4. Get connection string: `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/<database>`
5. Set as `MONGODB_URI` environment variable

### Connection String Format
```
mongodb+srv://USERNAME:PASSWORD@cluster0.xxxxx.mongodb.net/lifevault?retryWrites=true&w=majority
```

---

## Worker Process (Notifications & Reminders)

### Option 1: Embedded Worker (Simpler, single service)
```bash
RUN_EMBEDDED_WORKER=true
```
Worker runs in same process as API server. Good for small deployments.

### Option 2: Separate Worker Process (Recommended for production)
Create two services:

**Main API Service:**
```bash
RUN_EMBEDDED_WORKER=false
npm start
```

**Worker Service:**
```bash
RUN_EMBEDDED_WORKER=true  # or omit this and use npm run worker
npm run worker
```

Both services share the same `MONGODB_URI`.

---

## Platform-Specific Guides

### Render

**Service Type:** Web Service  
**Root Directory:** `.` (or leave blank)  
**Build Command:** `npm install && npm run build`  
**Start Command:** `npm start`  

Add environment variables in Render dashboard.

### Railway

**Root Directory:** `/` (or leave blank)  
**Build Command:** `npm install && npm run build`  
**Start Command:** `npm start`  

Add environment variables in Railway dashboard.

### Heroku

```bash
heroku create lifevault-app
heroku addons:create mongolab:sandbox
heroku config:set SESSION_SECRET=$(openssl rand -hex 32)
heroku config:set NODE_ENV=production
heroku config:set TRUST_PROXY=true
heroku config:set RUN_EMBEDDED_WORKER=true
git push heroku main
```

### AWS Elastic Beanstalk

Create `Procfile`:
```
web: npm start
```

Set environment variables in EB console.

### Docker

**Dockerfile:**
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

**Build & Run:**
```bash
docker build -t lifevault .
docker run -p 3000:3000 --env-file .env lifevault
```

---

## Media Storage

### Local Storage (Default)
```bash
UPLOADS_DIR=./data/uploads
```
Files stored on server filesystem. Not recommended for multi-instance deployments.

### Cloud Storage (Production)
Implement cloud storage adapter:
- AWS S3 / R2
- Google Cloud Storage
- Azure Blob Storage

Replace `server/integrations/storage/LocalObjectStorage.ts` with cloud adapter.

---

## Health Check Endpoint

```
GET /api/health
```

**Response (healthy):**
```json
{
  "ok": true,
  "dbConnected": true,
  "serverTimeUtc": "2026-12-04T12:00:00.000Z"
}
```

Configure your deployment service to poll this endpoint.

---

## Common Deployment Issues

### 1. "backend directory not found"
**Fix:** Set Root Directory to `.` or leave blank (not `backend`)

### 2. Database connection fails
**Fix:** 
- Whitelist deployment service IP in MongoDB Atlas
- Verify `MONGODB_URI` connection string format
- Check database user has correct permissions

### 3. Session SECRET missing
**Fix:** Set `SESSION_SECRET` environment variable (min 32 characters)

### 4. Build fails
**Fix:**
- Run `npm run lint` locally first
- Check Node.js version (requires Node 18+)
- Verify TypeScript compiles: `npx tsc --noEmit`

### 5. Media uploads fail
**Fix:**
- Ensure `UPLOADS_DIR` is writable
- Check `MAX_UPLOAD_BYTES` and `ACCOUNT_STORAGE_QUOTA_BYTES`
- For production, use cloud storage adapter

---

## Post-Deployment Checklist

- [ ] Health endpoint returns `200 OK`
- [ ] Database connection successful
- [ ] Demo login works (if `ENABLE_DEMO_AUTH=true`)
- [ ] User registration works
- [ ] Memory creation works
- [ ] Media upload works
- [ ] Session persistence works (login, reload page, still authenticated)
- [ ] Admin endpoints reject non-admin users (403)
- [ ] Capsule UTC gate enforces lock correctly
- [ ] Notification worker polls and processes jobs (check logs)

---

## Monitoring

### Application Logs
Structured JSON logs include:
- `timestampUtc`
- `level` (info/warn/error)
- `event` (action identifier)
- Request metadata (`method`, `path`, `status`, `duration`, `userId`, `correlationId`)

### Key Metrics to Monitor
- Database connection status (`db_connected` logs)
- API response times (`request_completed` logs)
- Worker cycle stats (`notification_cycle_completed` logs)
- Error rates (`unhandled_error`, `notification_dispatch_failed` logs)
- Memory/CPU usage

---

## Scaling

### Horizontal Scaling (Multiple API Instances)
- Set `RUN_EMBEDDED_WORKER=false` on API instances
- Run dedicated worker instance(s) separately
- Use cloud object storage (not local filesystem)
- Ensure MongoDB connection pool is sized appropriately

### Database Scaling
- Enable MongoDB Atlas auto-scaling
- Add indexes for frequently queried fields (already defined in models)
- Monitor slow query logs

---

## Backup & Recovery

### Automated Backups (MongoDB Atlas)
Enable continuous backups in Atlas console (included in free tier).

### Manual Backup
```bash
mongodump --uri="mongodb+srv://user:pass@cluster.mongodb.net/lifevault" --out=./backup
```

### Restore
```bash
mongorestore --uri="mongodb+srv://user:pass@cluster.mongodb.net/lifevault" ./backup/lifevault
```

---

## Support

For deployment issues, check:
1. Application logs
2. `GET /api/health` response
3. MongoDB Atlas metrics
4. Environment variables configuration

For bug reports, include:
- Deployment platform
- Node.js version
- Error logs with `correlationId`
- Steps to reproduce
