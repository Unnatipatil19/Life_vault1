import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

export interface TestContextHandle {
  baseUrl: string;
  uploadsDir: string;
  teardown: () => Promise<void>;
  request: (
    pathName: string,
    options?: {
      method?: string;
      token?: string;
      body?: unknown;
      headers?: Record<string, string>;
      formData?: FormData;
    },
  ) => Promise<{ status: number; data: Record<string, unknown>; raw: Response }>;
}

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        srv.close(() => reject(new Error('Failed to get free port')));
        return;
      }
      const { port } = addr;
      srv.close(() => resolve(port));
    });
  });
}

async function waitForPort(port: number, timeoutMs = 15_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ok = await new Promise<boolean>((resolve) => {
      const sock = net.connect(port, '127.0.0.1', () => {
        sock.destroy();
        resolve(true);
      });
      sock.on('error', () => resolve(false));
    });
    if (ok) return;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for MongoDB on port ${port}`);
}

function resolveMongodExecutable(): string {
  const candidates = [
    process.env.MONGOD_BIN,
    'C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
    'mongod',
  ].filter(Boolean) as string[];

  for (const candidate of candidates) {
    if (candidate === 'mongod' || fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error('mongod binary not found and MONGODB_URI_TEST not set.');
}

export async function createTestHarness(): Promise<TestContextHandle> {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lifevault-test-'));
  const uploadsDir = path.join(tmpRoot, 'uploads');
  const dbDir = path.join(tmpRoot, 'db');
  fs.mkdirSync(uploadsDir, { recursive: true });
  fs.mkdirSync(dbDir, { recursive: true });

  process.env.NODE_ENV = 'test';
  process.env.UPLOADS_DIR = uploadsDir;
  process.env.SESSION_SECRET = 'test-session-secret-with-plenty-of-entropy-1234';
  process.env.ENABLE_DEMO_AUTH = 'true';
  process.env.RUN_EMBEDDED_WORKER = 'false';

  let mongodProc: ChildProcess | null = null;
  let mongoUri = process.env.MONGODB_URI_TEST;

  if (!mongoUri) {
    const mongoPort = await getFreePort();
    const mongodBin = resolveMongodExecutable();
    mongodProc = spawn(mongodBin, ['--dbpath', dbDir, '--port', String(mongoPort), '--bind_ip', '127.0.0.1'], {
      stdio: 'ignore',
      windowsHide: true,
    });
    await waitForPort(mongoPort);
    mongoUri = `mongodb://127.0.0.1:${mongoPort}/lifevault_test`;
  }

  process.env.MONGODB_URI = mongoUri;

  const { connectDatabase, disconnectDatabase } = await import('../../server/config/database.ts');
  const { createApp } = await import('../../server/app.ts');

  await connectDatabase(mongoUri);
  const app = createApp();

  const server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address() as net.AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    uploadsDir,
    async request(pathName, options = {}) {
      const headers = new Headers(options.headers);
      if (options.token) {
        headers.set('Authorization', `Bearer ${options.token}`);
      }
      let body: BodyInit | undefined;
      if (options.formData) {
        body = options.formData;
      } else if (options.body !== undefined) {
        headers.set('Content-Type', 'application/json');
        body = JSON.stringify(options.body);
      }

      const raw = await fetch(`${baseUrl}${pathName}`, {
        method: options.method ?? 'GET',
        headers,
        body,
      });

      const ct = raw.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? ((await raw.json()) as Record<string, unknown>) : {};
      return { status: raw.status, data, raw };
    },
    async teardown() {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await disconnectDatabase();
      if (mongodProc && !mongodProc.killed) {
        mongodProc.kill('SIGTERM');
        await new Promise((r) => setTimeout(r, 300));
      }
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    },
  };
}
