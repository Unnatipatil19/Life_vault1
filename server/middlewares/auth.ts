import type { NextFunction, Request, Response } from 'express';
import type { UserProfile } from '../../src/types.ts';
import type { UserRole } from '../constants/index.ts';
import { auditRepository } from '../repositories/auditRepository.ts';
import { sessionRepository } from '../repositories/sessionRepository.ts';
import { userRepository } from '../repositories/userRepository.ts';
import { verifySessionToken } from '../utils/crypto.ts';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.ts';
import type { RequestWithContext } from './requestId.ts';

export interface AuthContext {
  userId: string;
  role: UserRole;
  sessionId: string;
  user: UserProfile;
}

export interface AuthedRequest extends RequestWithContext {
  auth?: AuthContext;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim() || null;
}

export async function resolveBearerAuth(token: string): Promise<AuthContext | null> {
  const parsed = verifySessionToken(token);
  if (!parsed) return null;

  const session = await sessionRepository.findValidSession(parsed.sessionId, parsed.userId);
  if (!session) return null;

  const record = await userRepository.findByIdRaw(session.userId);
  if (!record || record.status !== 'active') {
    return null;
  }

  return {
    userId: record._id,
    role: record.role,
    sessionId: session._id,
    user: userRepository.toPublicProfile(record),
  };
}

export async function requireAuth(
  req: AuthedRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new UnauthorizedError('UNAUTHORIZED', 'Authentication required.');
    }
    const auth = await resolveBearerAuth(token);
    if (!auth) {
      throw new UnauthorizedError('SESSION_EXPIRED', 'Session is invalid or expired.');
    }
    req.auth = auth;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return async (req: AuthedRequest, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.auth) {
        throw new UnauthorizedError('UNAUTHORIZED', 'Authentication required.');
      }
      if (!allowedRoles.includes(req.auth.role)) {
        await auditRepository.record({
          actorId: req.auth.userId,
          actorRole: req.auth.role,
          action: 'privileged_access_denied',
          targetType: 'route',
          targetId: req.path,
          outcome: 'denied',
          correlationId: req.requestId,
        });
        throw new ForbiddenError('FORBIDDEN', 'Insufficient permissions for this operation.');
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
