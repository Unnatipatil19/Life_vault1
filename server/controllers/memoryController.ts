import type { NextFunction, Response } from 'express';
import type { AuthedRequest } from '../middlewares/auth.ts';
import { memoryService } from '../services/memoryService.ts';

export const memoryController = {
  async list(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const year = typeof req.query.year === 'string' ? req.query.year : undefined;
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const from = typeof req.query.from === 'string' ? req.query.from : undefined;
      const to = typeof req.query.to === 'string' ? req.query.to : undefined;
      const location = typeof req.query.location === 'string' ? req.query.location : undefined;
      const page = req.query.page !== undefined ? Number(req.query.page) : undefined;
      const limit = req.query.limit !== undefined ? Number(req.query.limit) : undefined;

      const result = await memoryService.listMemories(req.auth!.userId, {
        category,
        year,
        q,
        from,
        to,
        location,
        page,
        limit,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async getOne(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const memory = await memoryService.getMemory(req.auth!.userId, String(req.params.id));
      res.json({ memory });
    } catch (err) {
      next(err);
    }
  },

  async create(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const idempotencyKey = req.header('X-Idempotency-Key') ?? undefined;
      const result = await memoryService.createMemory(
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

  async update(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await memoryService.updateMemory(
        req.auth!.userId,
        String(req.params.id),
        req.body,
        req.requestId,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async remove(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await memoryService.deleteMemory(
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
