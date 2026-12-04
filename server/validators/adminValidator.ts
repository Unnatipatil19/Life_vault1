import type { Request } from 'express';
import { ValidationError } from '../utils/errors.ts';

export function validateAdminReason(req: Request): void {
  const { reason } = req.body ?? {};
  if (typeof reason !== 'string' || reason.trim().length < 3 || reason.trim().length > 300) {
    throw new ValidationError(
      'INVALID_REASON',
      'An audit reason (3–300 characters) is required for this administrative action.',
    );
  }
}
