import type { RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { AppError } from '../lib/errors.js';
import { authOf } from './authenticate.js';

// ponytail: compteurs en mémoire (une instance, ADR-010) ; magasin partagé au-delà.
const limiter = (rule: { max: number; windowSeconds: number }, key: Parameters<typeof rateLimit>[0]) =>
  rateLimit({
    ...key,
    windowMs: rule.windowSeconds * 1000,
    limit: rule.max,
    standardHeaders: 'draft-6',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new AppError('RATE_LIMITED')),
  });

export const byAddress = (rule: { max: number; windowSeconds: number }): RequestHandler =>
  limiter(rule, { keyGenerator: (req) => ipKeyGenerator(req.ip ?? '') });

export const byUser = (rule: { max: number; windowSeconds: number }): RequestHandler =>
  limiter(rule, { keyGenerator: (_req, res) => authOf(res).userId });

export const bySession = (rule: { max: number; windowSeconds: number }): RequestHandler =>
  limiter(rule, { keyGenerator: (_req, res) => authOf(res).sessionId });
