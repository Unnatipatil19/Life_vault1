import { connectDatabase, disconnectDatabase } from './config/database.ts';
import { config } from './config/env.ts';
import { logger } from './config/logger.ts';
import { runNotificationCycle } from './jobs/notificationWorker.ts';

async function startWorker(): Promise<void> {
  await connectDatabase();
  logger.info('worker_started', { pollIntervalMs: config.workerPollIntervalMs });

  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await runNotificationCycle();
    } catch (err) {
      logger.error('worker_cycle_error', {
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      running = false;
    }
  };

  await tick();
  const timer = setInterval(() => {
    void tick();
  }, config.workerPollIntervalMs);

  const shutdown = async (signal: string) => {
    logger.info('worker_shutting_down', { signal });
    clearInterval(timer);
    await disconnectDatabase();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startWorker().catch((err) => {
  logger.error('worker_boot_failed', { error: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
