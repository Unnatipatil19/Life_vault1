import { Router } from 'express';
import multer from 'multer';
import { config } from '../config/env.ts';
import { mediaController } from '../controllers/mediaController.ts';
import { requireAuth } from '../middlewares/auth.ts';
import { createRateLimiter } from '../middlewares/rateLimit.ts';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
});

const uploadLimiter = createRateLimiter({
  prefix: 'upload',
  maxAttempts: 30,
  windowMs: 60_000,
  message: 'Too many upload requests. Please wait a minute.',
});

export const mediaRouter = Router();

mediaRouter.post(
  '/media/upload',
  requireAuth,
  uploadLimiter,
  upload.single('file'),
  mediaController.upload,
);
mediaRouter.delete('/media/:id', requireAuth, mediaController.remove);
mediaRouter.get('/gallery', requireAuth, mediaController.gallery);
mediaRouter.get('/media/:id', mediaController.deliver);
