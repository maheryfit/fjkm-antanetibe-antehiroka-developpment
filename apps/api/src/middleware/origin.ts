import type { RequestHandler } from 'express';
import { AppError } from '../lib/errors.js';

const originOf = (referer: string | undefined) => (referer && URL.canParse(referer) ? new URL(referer).origin : undefined);

/** Écritures : l'origine (ou à défaut le Referer) doit être autorisée (AUTH §7). */
export const requireOrigin =
  (allowed: readonly string[]): RequestHandler =>
  (req, _res, next) => {
    const origin = req.get('origin') ?? originOf(req.get('referer'));
    if (!origin || !allowed.includes(origin)) throw new AppError('AUTH_CSRF_INVALID');
    next();
  };
