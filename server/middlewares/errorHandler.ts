import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { logger } from '../config/logger.ts';
import { AppError } from '../utils/errors.ts';
import type { RequestWithContext } from './requestId.ts';

export function errorHandlerMiddleware(
  err: unknown,
  req: RequestWithContext,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = req.requestId;

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: err.code,
      code: err.code,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
      ...(err.extra ?? {}),
      ...(requestId ? { requestId } : {}),
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({
        success: false,
        error: 'FILE_TOO_LARGE',
        code: 'FILE_TOO_LARGE',
        message: 'Images must be 5 MB or smaller.',
        ...(requestId ? { requestId } : {}),
      });
      return;
    }
    res.status(400).json({
      success: false,
      error: 'UPLOAD_ERROR',
      code: 'UPLOAD_ERROR',
      message: 'Could not process the uploaded file.',
      ...(requestId ? { requestId } : {}),
    });
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      success: false,
      error: 'INVALID_JSON',
      code: 'INVALID_JSON',
      message: 'Malformed JSON request body.',
      ...(requestId ? { requestId } : {}),
    });
    return;
  }

  logger.error('unhandled_error', {
    requestId,
    method: req.method,
    path: req.path,
    error: err instanceof Error ? err : String(err),
  });

  res.status(500).json({
    success: false,
    error: 'INTERNAL_ERROR',
    code: 'INTERNAL_ERROR',
    message: 'An unexpected server error occurred.',
    ...(requestId ? { requestId } : {}),
  });
}
