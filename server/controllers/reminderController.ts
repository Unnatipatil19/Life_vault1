import type { NextFunction, Response } from 'express';
import type { AuthedRequest } from '../middlewares/auth.ts';
import { reminderService } from '../services/reminderService.ts';

export const reminderController = {
  async list(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await reminderService.listReminders(req.auth!.userId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async create(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const idempotencyKey = req.header('X-Idempotency-Key') ?? undefined;
      const result = await reminderService.createReminder(
        req.auth!.userId,
        req.body,
        idempotencyKey,
        req.requestId,
      );
      res.status(result.deduplicated ? 200 : 201).json(result);
    } catch (err) {
      next(err);
    }
  },

  async dismiss(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await reminderService.dismissReminder(
        req.auth!.userId,
        String(req.params.id),
        req.requestId,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async listInAppNotifications(
    req: AuthedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const notifications = await reminderService.listInAppNotifications(req.auth!.userId);
      res.json({ notifications });
    } catch (err) {
      next(err);
    }
  },

  async dismissInAppNotification(
    req: AuthedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const result = await reminderService.dismissInAppNotification(
        req.auth!.userId,
        String(req.params.id),
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
};
