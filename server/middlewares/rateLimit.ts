import type { NextFunction, Request, Response } from 'express';
import { RateLimitError } from '../utils/errors.ts';

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();

function pruneExpired(now: number): void {
  if (buckets.size < 2000) return;
  for (const [key, bucket] of buckets.entries()) {
    if (now > bucket.resetAt) buckets.delete(key);
  }
}

export function createRateLimiter(options: {
  prefix: string;
  maxAttempts: number;
  windowMs: number;
  message?: string;
}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (process.env.NODE_ENV === 'test' && req.header('X-Test-Rate-Limit') !== '1') {
      next();
      return;
    }
    const now = Date.now();
    pruneExpired(now);
    const key = `${options.prefix}:${req.ip || 'unknown'}`;
    const existing = buckets.get(key);

    if (!existing || now > existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > options.maxAttempts) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      next(new RateLimitError(options.message));
      return;
    }

    next();
  };
}
