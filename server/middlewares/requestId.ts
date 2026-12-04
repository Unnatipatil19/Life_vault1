import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { logger } from '../config/logger.ts';

export interface RequestWithContext extends Request {
  requestId?: string;
}

export function requestContextMiddleware(
  req: RequestWithContext,
  res: Response,
  next: NextFunction,
): void {
  const incoming = req.header('X-Request-Id');
  const requestId =
    incoming && /^[a-zA-Z0-9_-]{8,64}$/.test(incoming) ? incoming : `req_${crypto.randomUUID()}`;

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  const startedAt = Date.now();
  res.on('finish', () => {
    if (!req.path.startsWith('/api')) return;
    const userId = (req as { auth?: { userId?: string } }).auth?.userId ?? 'anonymous';
    logger.info('http_request', {
      requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - startedAt,
      userId,
    });
  });

  next();
}
