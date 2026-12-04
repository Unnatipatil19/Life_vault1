import { isDatabaseConnected } from '../config/database.ts';
import type { UserRole } from '../constants/index.ts';
import { auditRepository } from '../repositories/auditRepository.ts';
import { notificationRepository } from '../repositories/notificationRepository.ts';
import { sessionRepository } from '../repositories/sessionRepository.ts';
import { userRepository } from '../repositories/userRepository.ts';
import { NotFoundError } from '../utils/errors.ts';

export const adminService = {
  async getOperationalHealth() {
    const [userCounts, activeSessions, notificationQueue] = await Promise.all([
      userRepository.countByStatus(),
      sessionRepository.countActive(),
      notificationRepository.countByStatus(),
    ]);

    return {
      ok: isDatabaseConnected(),
      dbConnected: isDatabaseConnected(),
      serverTimeUtc: new Date().toISOString(),
      users: userCounts,
      activeSessions,
      notificationQueue,
    };
  },

  async suspendUser(
    actorId: string,
    actorRole: UserRole,
    targetUserId: string,
    reason: string,
    correlationId?: string,
  ) {
    const updated = await userRepository.updateStatus(targetUserId, 'suspended', reason.trim());
    if (!updated) {
      throw new NotFoundError('USER_NOT_FOUND', 'Target account not found.');
    }
    await sessionRepository.revokeAllForUser(targetUserId);
    await auditRepository.record({
      actorId,
      actorRole,
      action: 'account_suspended',
      targetType: 'user',
      targetId: targetUserId,
      outcome: 'success',
      reason: reason.trim(),
      correlationId,
    });
    return {
      id: updated._id,
      status: updated.status,
      statusReason: updated.statusReason,
    };
  },

  async reinstateUser(
    actorId: string,
    actorRole: UserRole,
    targetUserId: string,
    reason: string,
    correlationId?: string,
  ) {
    const updated = await userRepository.updateStatus(targetUserId, 'active', reason.trim());
    if (!updated) {
      throw new NotFoundError('USER_NOT_FOUND', 'Target account not found.');
    }
    await auditRepository.record({
      actorId,
      actorRole,
      action: 'account_reinstated',
      targetType: 'user',
      targetId: targetUserId,
      outcome: 'success',
      reason: reason.trim(),
      correlationId,
    });
    return {
      id: updated._id,
      status: updated.status,
      statusReason: updated.statusReason,
    };
  },

  async listAuditEvents(options?: { page?: number; limit?: number; outcome?: 'success' | 'denied' | 'error' }) {
    return auditRepository.listRecent(options);
  },

  async getSupportAccountMetadata(
    actorId: string,
    actorRole: UserRole,
    targetUserId: string,
    correlationId?: string,
  ) {
    const user = await userRepository.findByIdRaw(targetUserId);
    if (!user) {
      throw new NotFoundError('USER_NOT_FOUND', 'Account not found.');
    }
    await auditRepository.record({
      actorId,
      actorRole,
      action: 'support_metadata_viewed',
      targetType: 'user',
      targetId: targetUserId,
      outcome: 'success',
      correlationId,
    });
    // Strictly operational metadata; zero memory/capsule content
    return {
      id: user._id,
      role: user.role,
      status: user.status,
      timezone: user.timezone,
      language: user.language,
      notifyEmailReminders: user.notifyEmailReminders,
      notifyCapsuleUnlock: user.notifyCapsuleUnlock,
      createdAt: user.createdAt.toISOString(),
    };
  },
};
