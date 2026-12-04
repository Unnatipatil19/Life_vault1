import crypto from 'crypto';
import type { ArchiveStats, UserProfile } from '../../src/types.ts';
import { config } from '../config/env.ts';
import { logger } from '../config/logger.ts';
import { DEMO_USER_EMAIL } from '../constants/index.ts';
import { auditRepository } from '../repositories/auditRepository.ts';
import { passwordResetRepository } from '../repositories/passwordResetRepository.ts';
import { sessionRepository } from '../repositories/sessionRepository.ts';
import { userRepository } from '../repositories/userRepository.ts';
import {
  hashOpaqueToken,
  hashPassword,
  signSessionToken,
  verifyPassword,
} from '../utils/crypto.ts';
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../utils/errors.ts';
import { statsService } from './statsService.ts';

export interface AuthSessionResult {
  token: string;
  expiresAtUtc: string;
  user: UserProfile;
  stats: ArchiveStats;
}

export const authService = {
  async demoLogin(correlationId?: string): Promise<AuthSessionResult> {
    if (!config.enableDemoAuth) {
      throw new NotFoundError('DEMO_UNAVAILABLE', 'Demo account is disabled.');
    }
    const user = await userRepository.findByEmail(DEMO_USER_EMAIL);
    if (!user || user.status !== 'active') {
      throw new NotFoundError(
        'DEMO_UNAVAILABLE',
        'Demo account is not available. Please register.',
      );
    }
    const session = await sessionRepository.createSession(user._id);
    const token = signSessionToken(session._id, user._id);
    await auditRepository.record({
      actorId: user._id,
      actorRole: user.role,
      action: 'login_succeeded',
      targetType: 'user',
      targetId: user._id,
      outcome: 'success',
      reason: 'demo',
      correlationId,
    });
    return {
      token,
      expiresAtUtc: session.expiresAt.toISOString(),
      user: userRepository.toPublicProfile(user),
      stats: await statsService.getArchiveStats(user._id),
    };
  },

  async register(
    input: { name: string; email: string; password: string },
    correlationId?: string,
  ): Promise<AuthSessionResult> {
    const existing = await userRepository.findByEmail(input.email);
    if (existing) {
      // Non-enumerating safe conflict message
      throw new ConflictError('EMAIL_EXISTS', 'Unable to create account with those details.');
    }

    const { hash, salt } = hashPassword(input.password);
    try {
      const user = await userRepository.createUser({
        name: input.name,
        email: input.email,
        passwordHash: hash,
        passwordSalt: salt,
      });
      const session = await sessionRepository.createSession(user._id);
      const token = signSessionToken(session._id, user._id);
      await auditRepository.record({
        actorId: user._id,
        actorRole: user.role,
        action: 'account_created',
        targetType: 'user',
        targetId: user._id,
        outcome: 'success',
        correlationId,
      });
      return {
        token,
        expiresAtUtc: session.expiresAt.toISOString(),
        user: userRepository.toPublicProfile(user),
        stats: await statsService.getArchiveStats(user._id),
      };
    } catch (err: unknown) {
      if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: number }).code === 11000) {
        throw new ConflictError('EMAIL_EXISTS', 'Unable to create account with those details.');
      }
      throw err;
    }
  },

  async login(
    input: { email: string; password: string },
    correlationId?: string,
  ): Promise<AuthSessionResult> {
    const record = await userRepository.findByEmailWithAuth(input.email);
    if (!record || !verifyPassword(input.password, record.passwordHash, record.passwordSalt)) {
      await auditRepository.record({
        actorId: 'anonymous',
        actorRole: 'visitor',
        action: 'login_failed',
        targetType: 'user',
        targetId: 'redacted',
        outcome: 'denied',
        correlationId,
      });
      throw new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    if (record.status !== 'active') {
      await auditRepository.record({
        actorId: record._id,
        actorRole: record.role,
        action: 'login_blocked_status',
        targetType: 'user',
        targetId: record._id,
        outcome: 'denied',
        reason: record.status,
        correlationId,
      });
      throw new UnauthorizedError('ACCOUNT_INACTIVE', 'This account is currently unavailable.');
    }

    const session = await sessionRepository.createSession(record._id);
    const token = signSessionToken(session._id, record._id);
    await auditRepository.record({
      actorId: record._id,
      actorRole: record.role,
      action: 'login_succeeded',
      targetType: 'user',
      targetId: record._id,
      outcome: 'success',
      reason: 'password',
      correlationId,
    });

    return {
      token,
      expiresAtUtc: session.expiresAt.toISOString(),
      user: userRepository.toPublicProfile(record),
      stats: await statsService.getArchiveStats(record._id),
    };
  },

  async logout(userId: string, role: string, sessionId: string, correlationId?: string): Promise<void> {
    await sessionRepository.revokeSession(sessionId, userId);
    await auditRepository.record({
      actorId: userId,
      actorRole: role,
      action: 'logout',
      targetType: 'session',
      targetId: sessionId,
      outcome: 'success',
      correlationId,
    });
  },

  async requestPasswordReset(email: string, correlationId?: string): Promise<{ resetTokenForDev?: string }> {
    const user = await userRepository.findByEmail(email);
    if (!user || user.status !== 'active') {
      return {};
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashOpaqueToken(rawToken);
    await passwordResetRepository.createToken(user._id, tokenHash);

    await auditRepository.record({
      actorId: user._id,
      actorRole: user.role,
      action: 'password_reset_requested',
      targetType: 'user',
      targetId: user._id,
      outcome: 'success',
      correlationId,
    });

    // In production, deliver rawToken via email adapter only; never expose in API response.
    if (config.nodeEnv === 'test') {
      return { resetTokenForDev: rawToken };
    }
    logger.info('password_reset_token_issued', { userId: user._id, correlationId });
    return {};
  },

  async resetPassword(
    rawToken: string,
    newPassword: string,
    correlationId?: string,
  ): Promise<void> {
    const tokenHash = hashOpaqueToken(rawToken.trim());
    const consumed = await passwordResetRepository.consumeValidToken(tokenHash);
    if (!consumed) {
      throw new ValidationError('INVALID_RESET_TOKEN', 'Reset token is invalid or expired.');
    }

    const { hash, salt } = hashPassword(newPassword);
    await userRepository.updatePassword(consumed.userId, hash, salt);
    await sessionRepository.revokeAllForUser(consumed.userId);
    await auditRepository.record({
      actorId: consumed.userId,
      actorRole: 'user',
      action: 'password_reset_completed',
      targetType: 'user',
      targetId: consumed.userId,
      outcome: 'success',
      correlationId,
    });
  },
};
