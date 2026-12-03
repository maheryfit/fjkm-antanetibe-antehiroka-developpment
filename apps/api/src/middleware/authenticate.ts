import type { RequestHandler, Response } from 'express';
import type { Config } from '../config/env.js';
import type { Database } from '../db/client.js';
import type { Auth } from '../http/routes.js';
import type { Clock } from '../lib/clock.js';
import { AppError } from '../lib/errors.js';
import { findSession } from '../modules/auth/repository.js';
import { verifyAccess } from '../modules/auth/tokens.js';

export const authOf = (res: Response): Auth => res.locals.auth as Auth;

/** AUTH §3.4 : signature, puis état de la session et du compte à chaque requête. */
export const authenticate =
  (config: Config, db: Database, clock: Clock): RequestHandler =>
  async (req, res, next) => {
    const token: unknown = req.cookies?.[config.auth.cookie.accessName];
    if (typeof token !== 'string' || !token) throw new AppError('AUTH_REQUIRED');
    const now = clock();
    const ids = await verifyAccess(config, token, now);
    const found = await findSession(db, ids.sessionId);
    const alive =
      found &&
      found.session.userId === ids.userId &&
      !found.session.revokedAt &&
      found.session.idleExpiresAt > now &&
      found.session.absoluteExpiresAt > now &&
      found.user.status === 'active' &&
      !found.user.deletedAt;
    if (!alive) throw new AppError('AUTH_SESSION_REVOKED');
    res.locals.auth = { userId: ids.userId, sessionId: ids.sessionId, roleId: found.user.roleId } satisfies Auth;
    next();
  };
