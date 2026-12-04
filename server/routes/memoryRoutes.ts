import { Router } from 'express';
import { memoryController } from '../controllers/memoryController.ts';
import { requireAuth } from '../middlewares/auth.ts';
import { validateRequest } from '../middlewares/validate.ts';
import { validateListMemoriesQuery, validateMemoryBody } from '../validators/memoryValidator.ts';

export const memoryRouter = Router();

memoryRouter.use(requireAuth);
memoryRouter.get('/', validateRequest(validateListMemoriesQuery), memoryController.list);
memoryRouter.get('/:id', memoryController.getOne);
memoryRouter.post('/', validateRequest(validateMemoryBody), memoryController.create);
memoryRouter.put('/:id', validateRequest(validateMemoryBody), memoryController.update);
memoryRouter.delete('/:id', memoryController.remove);
