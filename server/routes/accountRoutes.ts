import { Router } from 'express';
import { accountController } from '../controllers/accountController.ts';
import { requireAuth } from '../middlewares/auth.ts';
import { validateRequest } from '../middlewares/validate.ts';
import { validateDeleteAccount, validateProfilePatch } from '../validators/accountValidator.ts';

export const accountRouter = Router();

accountRouter.patch('/profile', requireAuth, validateRequest(validateProfilePatch), accountController.updateProfile);
accountRouter.get('/account/export', requireAuth, accountController.exportArchive);
accountRouter.delete('/account', requireAuth, validateRequest(validateDeleteAccount), accountController.deleteAccount);
