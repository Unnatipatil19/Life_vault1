import type { NextFunction, Response } from 'express';
import {
  extractBearerToken,
  resolveBearerAuth,
  type AuthedRequest,
} from '../middlewares/auth.ts';
import type { RequestWithContext } from '../middlewares/requestId.ts';
import { mediaService } from '../services/mediaService.ts';
import { verifyMediaSignature } from '../utils/crypto.ts';
import { ForbiddenError } from '../utils/errors.ts';

export const mediaController = {
  async upload(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const parentType = req.body?.parentType === 'capsule' ? 'capsule' : 'memory';
      const parentId = typeof req.body?.parentId === 'string' ? req.body.parentId : '';
      const alt = typeof req.body?.alt === 'string' ? req.body.alt : undefined;

      const result = await mediaService.uploadMedia(
        req.auth!.userId,
        {
          file: req.file,
          parentType,
          parentId,
          alt,
        },
        req.requestId,
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },

  async remove(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await mediaService.deleteMedia(
        req.auth!.userId,
        String(req.params.id),
        req.requestId,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async gallery(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const page = req.query.page !== undefined ? Number(req.query.page) : undefined;
      const limit = req.query.limit !== undefined ? Number(req.query.limit) : undefined;
      const result = await mediaService.listGallery(req.auth!.userId, { q, page, limit });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async deliver(req: RequestWithContext, res: Response, next: NextFunction): Promise<void> {
    try {
      const mediaId = String(req.params.id);
      let ownerId: string | null = null;

      const uid = typeof req.query.uid === 'string' ? req.query.uid : '';
      const exp = typeof req.query.exp === 'string' ? req.query.exp : '';
      const sig = typeof req.query.sig === 'string' ? req.query.sig : '';

      if (uid && exp && sig && verifyMediaSignature(mediaId, uid, exp, sig)) {
        ownerId = uid;
      } else {
        const token = extractBearerToken(req);
        if (token) {
          const auth = await resolveBearerAuth(token);
          if (auth) ownerId = auth.userId;
        }
      }

      if (!ownerId) {
        throw new ForbiddenError('FORBIDDEN', 'Access denied or expired media link.');
      }

      const asset = await mediaService.resolveMediaForDelivery(mediaId, ownerId, req.requestId);
      if (asset.kind === 'external' && asset.externalUrl) {
        res.redirect(asset.externalUrl);
        return;
      }

      res.setHeader('Content-Type', asset.mimeType);
      res.setHeader(
        'Cache-Control',
        asset.isCapsuleMedia ? 'private, no-store' : 'private, max-age=300',
      );
      res.sendFile(asset.filePath!);
    } catch (err) {
      next(err);
    }
  },
};
