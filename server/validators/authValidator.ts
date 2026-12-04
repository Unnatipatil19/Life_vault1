import type { Request } from 'express';
import { ValidationError } from '../utils/errors.ts';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRegister(req: Request): void {
  const { name, email, password } = req.body ?? {};
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    throw new ValidationError('INVALID_NAME', 'Please enter your full name (2–80 characters).', [
      { field: 'name', message: 'Full name must be 2–80 characters.' },
    ]);
  }
  if (typeof email !== 'string' || email.trim().length > 254 || !EMAIL_RE.test(email.trim())) {
    throw new ValidationError('INVALID_EMAIL', 'Please enter a valid email address.', [
      { field: 'email', message: 'Invalid email address.' },
    ]);
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new ValidationError('INVALID_PASSWORD', 'Password must be between 8 and 128 characters.', [
      { field: 'password', message: 'Password must be 8–128 characters.' },
    ]);
  }
}

export function validateLogin(req: Request): void {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    throw new ValidationError('INVALID_CREDENTIALS', 'Email and password are required.');
  }
}

export function validateForgotPassword(req: Request): void {
  const { email } = req.body ?? {};
  if (typeof email !== 'string' || !EMAIL_RE.test(email.trim())) {
    throw new ValidationError('INVALID_EMAIL', 'Please enter a valid email address.');
  }
}

export function validateResetPassword(req: Request): void {
  const { token, newPassword } = req.body ?? {};
  if (typeof token !== 'string' || token.trim().length < 16) {
    throw new ValidationError('INVALID_TOKEN', 'A valid reset token is required.');
  }
  if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) {
    throw new ValidationError(
      'INVALID_PASSWORD',
      'New password must be between 8 and 128 characters.',
    );
  }
}
