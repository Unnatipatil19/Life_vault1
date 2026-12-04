import type { NextFunction, Response } from 'express';
import type { AuthedRequest } from '../middlewares/auth.ts';
import { adminService } from '../services/adminService.ts';

export const adminController = {
  async health(_req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const health = await adminService.getOperationalHealth();
      res.json(health);
    } catch (err) {
      next(err);
    }
  },

  async suspendUser(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await adminService.suspendUser(
        req.auth!.userId,
        req.auth!.role,
        String(req.params.id),
        req.body.reason,
        req.requestId,
      );
      res.json({ user: result });
    } catch (err) {
      next(err);
    }
  },

  async reinstateUser(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await adminService.reinstateUser(
        req.auth!.userId,
        req.auth!.role,
        String(req.params.id),
        req.body.reason,
        req.requestId,
      );
      res.json({ user: result });
    } catch (err) {
      next(err);
    }
  },

  async auditEvents(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = req.query.page !== undefined ? Number(req.query.page) : 1;
      const limit = req.query.limit !== undefined ? Number(req.query.limit) : 50;
      const outcome =
        req.query.outcome === 'success' ||
        req.query.outcome === 'denied' ||
        req.query.outcome === 'error'
          ? req.query.outcome
          : undefined;
      const result = await adminService.listAuditEvents({ page, limit, outcome });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async supportMetadata(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const metadata = await adminService.getSupportAccountMetadata(
        req.auth!.userId,
        req.auth!.role,
        String(req.params.id),
        req.requestId,
      );
      res.json({ account: metadata });
    } catch (err) {
      next(err);
    }
  },
};
