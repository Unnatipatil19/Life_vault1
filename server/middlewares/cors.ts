import type { NextFunction, Request, Response } from 'express';
import { config } from '../config/env.ts';
import { logger } from '../config/logger.ts';

/**
 * CORS middleware.
 *
 * In production: allows only origins listed in config.allowedOrigins
 * (populated from APP_URL and FRONTEND_URL environment variables).
 *
 * In development/test: allows all localhost origins automatically.
 *
 * Always handles OPTIONS preflight so fetch/XHR from a separate frontend
 * domain works without a 404 or 405.
 */
export function corsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;

  if (origin) {
    const allowed =
      config.nodeEnv !== 'production' ||
      config.allowedOrigins.length === 0 ||
      config.allowedOrigins.includes(origin);

    if (allowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    } else {
      logger.warn('cors_origin_rejected', { origin });
    }
  }

  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader(
    'Access-Control-Allow-Methods',
    'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  );
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Request-Id, X-Idempotency-Key',
  );
  res.setHeader('Access-Control-Max-Age', '86400');

  // Preflight — respond immediately with 204
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }

  next();
}
