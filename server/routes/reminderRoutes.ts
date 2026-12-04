import { Router } from 'express';
import { reminderController } from '../controllers/reminderController.ts';
import { requireAuth } from '../middlewares/auth.ts';
import { validateRequest } from '../middlewares/validate.ts';
import { validateCreateReminder } from '../validators/reminderValidator.ts';

export const reminderRouter = Router();

reminderRouter.use(requireAuth);
reminderRouter.get('/reminders', reminderController.list);
reminderRouter.post('/reminders', validateRequest(validateCreateReminder), reminderController.create);
reminderRouter.delete('/reminders/:id', reminderController.dismiss);
reminderRouter.get('/notifications', reminderController.listInAppNotifications);
reminderRouter.delete('/notifications/:id', reminderController.dismissInAppNotification);
