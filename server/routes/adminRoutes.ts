import { Router } from 'express';
import { adminController } from '../controllers/adminController.ts';
import { requireAuth, requireRole } from '../middlewares/auth.ts';
import { validateRequest } from '../middlewares/validate.ts';
import { validateAdminReason } from '../validators/adminValidator.ts';

export const adminRouter = Router();

adminRouter.use(requireAuth);

adminRouter.get('/admin/health', requireRole('admin'), adminController.health);
adminRouter.post(
  '/admin/users/:id/suspend',
  requireRole('admin'),
  validateRequest(validateAdminReason),
  adminController.suspendUser,
);
adminRouter.post(
  '/admin/users/:id/reinstate',
  requireRole('admin'),
  validateRequest(validateAdminReason),
  adminController.reinstateUser,
);
adminRouter.get('/admin/audit-events', requireRole('admin'), adminController.auditEvents);

adminRouter.get('/support/users/:id', requireRole('support', 'admin'), adminController.supportMetadata);
