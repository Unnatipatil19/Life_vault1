import type { NextFunction, Response } from 'express';
import type { AuthedRequest } from '../middlewares/auth.ts';
import { capsuleService } from '../services/capsuleService.ts';

export const capsuleController = {
  async list(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await capsuleService.listCapsules(req.auth!.userId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async open(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await capsuleService.openCapsule(
        req.auth!.userId,
        String(req.params.id),
        req.requestId,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async create(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const idempotencyKey = req.header('X-Idempotency-Key') ?? undefined;
      const result = await capsuleService.createCapsule(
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

  async remove(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await capsuleService.deleteCapsule(
        req.auth!.userId,
        String(req.params.id),
        req.requestId,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
};
