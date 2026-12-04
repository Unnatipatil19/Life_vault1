import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createApp } from './server/app.ts';
import { connectDatabase, disconnectDatabase } from './server/config/database.ts';
import { config } from './server/config/env.ts';
import { logger } from './server/config/logger.ts';
import { runNotificationCycle } from './server/jobs/notificationWorker.ts';
import { errorHandlerMiddleware } from './server/middlewares/errorHandler.ts';
import { seedDemoArchiveIfEnabled } from './server/services/seedService.ts';

async function startServer(): Promise<void> {
  fs.mkdirSync(config.uploadsDir, { recursive: true });
  await connectDatabase();
  await seedDemoArchiveIfEnabled();

  const app = createApp();

  if (config.nodeEnv !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use(errorHandlerMiddleware);

  let workerTimer: NodeJS.Timeout | null = null;
  if (config.runEmbeddedWorker) {
    workerTimer = setInterval(() => {
      void runNotificationCycle().catch((err) => {
        logger.error('embedded_worker_error', {
          error: err instanceof Error ? err.message : String(err),
        });
      });
    }, config.workerPollIntervalMs);
  }

  const server = app.listen(config.port, '0.0.0.0', () => {
    logger.info('server_listening', { port: config.port, env: config.nodeEnv });
    console.log(`LifeVault server listening on http://localhost:${config.port}`);
  });

  const shutdown = async (signal: string) => {
    logger.info('server_shutting_down', { signal });
    if (workerTimer) clearInterval(workerTimer);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startServer().catch((err) => {
  logger.error('server_boot_failed', { error: err instanceof Error ? err.message : String(err) });
  console.error('Failed to start LifeVault server:', err);
  process.exit(1);
});
