import { Router } from 'express';
import { authController } from '../controllers/authController.ts';
import { requireAuth } from '../middlewares/auth.ts';
import { createRateLimiter } from '../middlewares/rateLimit.ts';
import { validateRequest } from '../middlewares/validate.ts';
import {
  validateForgotPassword,
  validateLogin,
  validateRegister,
  validateResetPassword,
} from '../validators/authValidator.ts';

const registerLimiter = createRateLimiter({
  prefix: 'reg',
  maxAttempts: 15,
  windowMs: 60_000,
  message: 'Too many registration attempts. Please wait a minute.',
});

const loginLimiter = createRateLimiter({
  prefix: 'login',
  maxAttempts: 20,
  windowMs: 60_000,
  message: 'Too many sign-in attempts. Please wait a minute.',
});

const recoveryLimiter = createRateLimiter({
  prefix: 'recovery',
  maxAttempts: 10,
  windowMs: 60_000,
  message: 'Too many recovery attempts. Please wait a minute.',
});

export const authRouter = Router();

authRouter.post('/demo', authController.demo);
authRouter.post('/register', registerLimiter, validateRequest(validateRegister), authController.register);
authRouter.post('/login', loginLimiter, validateRequest(validateLogin), authController.login);
authRouter.post('/logout', requireAuth, authController.logout);
authRouter.get('/me', requireAuth, authController.me);
authRouter.post(
  '/forgot-password',
  recoveryLimiter,
  validateRequest(validateForgotPassword),
  authController.forgotPassword,
);
authRouter.post(
  '/reset-password',
  recoveryLimiter,
  validateRequest(validateResetPassword),
  authController.resetPassword,
);
