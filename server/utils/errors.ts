export interface FieldError {
  field: string;
  message: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly errors?: FieldError[];
  public readonly extra?: Record<string, unknown>;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    options?: { errors?: FieldError[]; extra?: Record<string, unknown> },
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.errors = options?.errors;
    this.extra = options?.extra;
  }
}

export class ValidationError extends AppError {
  constructor(code: string, message: string, errors?: FieldError[]) {
    super(400, code, message, { errors });
    this.name = 'ValidationError';
  }
}

export class UnauthorizedError extends AppError {
  constructor(code = 'UNAUTHORIZED', message = 'Authentication required.') {
    super(401, code, message);
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends AppError {
  constructor(code = 'FORBIDDEN', message = 'Access denied.', extra?: Record<string, unknown>) {
    super(403, code, message, { extra });
    this.name = 'ForbiddenError';
  }
}

export class NotFoundError extends AppError {
  constructor(code = 'NOT_FOUND', message = 'Resource not found.') {
    super(404, code, message);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends AppError {
  constructor(code = 'CONFLICT', message = 'Resource conflict.', extra?: Record<string, unknown>) {
    super(409, code, message, { extra });
    this.name = 'ConflictError';
  }
}

export class RateLimitError extends AppError {
  constructor(message = 'Too many requests. Please try again later.') {
    super(429, 'RATE_LIMITED', message);
    this.name = 'RateLimitError';
  }
}
