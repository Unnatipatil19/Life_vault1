import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  trustProxy: boolean;
  mongodbUri: string;
  sessionSecret: string;
  enableDemoAuth: boolean;
  uploadsDir: string;
  maxUploadBytes: number;
  accountStorageQuotaBytes: number;
  runEmbeddedWorker: boolean;
  workerPollIntervalMs: number;
}

function parseNodeEnv(raw?: string): AppConfig['nodeEnv'] {
  if (raw === 'production' || raw === 'test') return raw;
  return 'development';
}

function resolveSessionSecret(nodeEnv: AppConfig['nodeEnv']): string {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (nodeEnv === 'production') {
    throw new Error('SESSION_SECRET (>= 16 chars) is required in production.');
  }
  return crypto.randomBytes(32).toString('hex');
}

export function loadConfig(): AppConfig {
  const nodeEnv = parseNodeEnv(process.env.NODE_ENV);
  const enableDemoAuth =
    process.env.ENABLE_DEMO_AUTH !== undefined
      ? process.env.ENABLE_DEMO_AUTH === 'true'
      : nodeEnv !== 'production';

  return {
    nodeEnv,
    port: Number(process.env.PORT) || 3000,
    trustProxy: process.env.TRUST_PROXY === 'true',
    mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/lifevault',
    sessionSecret: resolveSessionSecret(nodeEnv),
    enableDemoAuth,
    uploadsDir: path.resolve(process.cwd(), process.env.UPLOADS_DIR || 'data/uploads'),
    maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES) || 5 * 1024 * 1024,
    accountStorageQuotaBytes: Number(process.env.ACCOUNT_STORAGE_QUOTA_BYTES) || 100 * 1024 * 1024,
    runEmbeddedWorker:
      process.env.RUN_EMBEDDED_WORKER !== undefined
        ? process.env.RUN_EMBEDDED_WORKER === 'true'
        : nodeEnv !== 'production',
    workerPollIntervalMs: Number(process.env.WORKER_POLL_INTERVAL_MS) || 15_000,
  };
}

export const config: AppConfig = loadConfig();
