import type { RequestHandler } from 'express';
import type { Config } from '../config/env.js';
import { AppError } from '../lib/errors.js';
import { csrfFor, sameSecret } from '../modules/auth/tokens.js';
import { authOf } from './authenticate.js';

export const requireCsrfToken =
  (config: Config): RequestHandler =>
  (req, res, next) => {
    if (!sameSecret(req.get('x-csrf-token') ?? '', csrfFor(config, authOf(res).sessionId))) {
      throw new AppError('AUTH_CSRF_INVALID');
    }
    next();
  };
