import type { NextFunction, Request, Response } from 'express';
import type { AuthedRequest } from '../middlewares/auth.ts';
import type { RequestWithContext } from '../middlewares/requestId.ts';
import { authService } from '../services/authService.ts';
import { statsService } from '../services/statsService.ts';

export const authController = {
  async demo(req: RequestWithContext, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.demoLogin(req.requestId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async register(req: RequestWithContext, res: Response, next: NextFunction): Promise<void> {
    try {
      const { name, email, password } = req.body;
      const result = await authService.register({ name, email, password }, req.requestId);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },

  async login(req: RequestWithContext, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = req.body;
      const result = await authService.login({ email, password }, req.requestId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async logout(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (req.auth) {
        await authService.logout(req.auth.userId, req.auth.role, req.auth.sessionId, req.requestId);
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  },

  async me(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const auth = req.auth!;
      res.json({
        user: auth.user,
        stats: await statsService.getArchiveStats(auth.userId),
        serverTimeUtc: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  },

  async forgotPassword(req: RequestWithContext, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email } = req.body;
      const out = await authService.requestPasswordReset(email, req.requestId);
      res.json({
        ok: true,
        message: 'If an account matches that email, recovery instructions have been sent.',
        ...(out.resetTokenForDev ? { resetTokenForDev: out.resetTokenForDev } : {}),
      });
    } catch (err) {
      next(err);
    }
  },

  async resetPassword(req: RequestWithContext, res: Response, next: NextFunction): Promise<void> {
    try {
      const { token, newPassword } = req.body;
      await authService.resetPassword(token, newPassword, req.requestId);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  },
};
