import { Router } from 'express';
import { capsuleController } from '../controllers/capsuleController.ts';
import { requireAuth } from '../middlewares/auth.ts';
import { validateRequest } from '../middlewares/validate.ts';
import { validateCreateCapsule } from '../validators/capsuleValidator.ts';

export const capsuleRouter = Router();

capsuleRouter.use(requireAuth);
capsuleRouter.get('/', capsuleController.list);
capsuleRouter.get('/:id', capsuleController.open);
capsuleRouter.post('/', validateRequest(validateCreateCapsule), capsuleController.create);
capsuleRouter.delete('/:id', capsuleController.remove);
