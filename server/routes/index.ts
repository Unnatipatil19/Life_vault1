import { Router } from 'express';
import { isDatabaseConnected } from '../config/database.ts';
import { NotFoundError } from '../utils/errors.ts';
import { accountRouter } from './accountRoutes.ts';
import { adminRouter } from './adminRoutes.ts';
import { authRouter } from './authRoutes.ts';
import { capsuleRouter } from './capsuleRoutes.ts';
import { mediaRouter } from './mediaRoutes.ts';
import { memoryRouter } from './memoryRoutes.ts';
import { reminderRouter } from './reminderRoutes.ts';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  const dbConnected = isDatabaseConnected();
  res.status(dbConnected ? 200 : 503).json({
    ok: dbConnected,
    dbConnected,
    serverTimeUtc: new Date().toISOString(),
  });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/', accountRouter);
apiRouter.use('/memories', memoryRouter);
apiRouter.use('/', mediaRouter);
apiRouter.use('/capsules', capsuleRouter);
apiRouter.use('/', reminderRouter);
apiRouter.use('/', adminRouter);

apiRouter.use((_req, _res, next) => {
  next(new NotFoundError('NOT_FOUND', 'API route not found.'));
});
