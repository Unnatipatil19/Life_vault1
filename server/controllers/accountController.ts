import type { NextFunction, Response } from 'express';
import type { AuthedRequest } from '../middlewares/auth.ts';
import { accountService } from '../services/accountService.ts';

export const accountController = {
  async updateProfile(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = await accountService.updateProfile(
        req.auth!.userId,
        {
          name: req.body.name,
          timezone: req.body.timezone,
          language: req.body.language,
          theme: req.body.theme,
          notifyEmailReminders: req.body.notifyEmailReminders,
          notifyCapsuleUnlock: req.body.notifyCapsuleUnlock,
          autoAnniversaryReminders: req.body.autoAnniversaryReminders,
        },
        req.requestId,
      );
      res.json({ user });
    } catch (err) {
      next(err);
    }
  },

  async exportArchive(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.auth!.userId;
      const archive = await accountService.exportOwnerArchive(userId, req.requestId);
      res.setHeader('Content-Disposition', `attachment; filename="lifevault-archive-${userId}.json"`);
      res.json(archive);
    } catch (err) {
      next(err);
    }
  },

  async deleteAccount(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      await accountService.deleteAccount(req.auth!.userId, req.requestId);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  },
};
