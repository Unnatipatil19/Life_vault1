import express, { type Express } from 'express';
import { config } from './config/env.ts';
import { errorHandlerMiddleware } from './middlewares/errorHandler.ts';
import { corsMiddleware } from './middlewares/cors.ts';
import { requestContextMiddleware } from './middlewares/requestId.ts';
import { securityHeadersMiddleware } from './middlewares/securityHeaders.ts';
import { apiRouter } from './routes/index.ts';

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) {
    app.set('trust proxy', 1);
  }

  // CORS must be first — handles OPTIONS preflight before any other middleware
  app.use(corsMiddleware);

  app.use(requestContextMiddleware);
  app.use(securityHeadersMiddleware);
  app.use(express.json({ limit: '1mb' }));

  app.use('/api', apiRouter);
  app.use(errorHandlerMiddleware);

  return app;
}
