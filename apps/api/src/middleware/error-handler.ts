import { ERROR_CODES, type ErrorCode, type Problem } from '@fjkm/contracts';
import type { ErrorRequestHandler } from 'express';
import type { Logger } from 'pino';
import { AppError, TITLES } from '../lib/errors.js';
import type { Failure } from '../modules/logs/recorder.js';

/** Erreurs d'Express et de body-parser (statut 4xx porté par l'objet) traduites en codes stables. */
function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const status = (error as { status?: unknown } | null)?.status;
  if (status === ERROR_CODES.PAYLOAD_TOO_LARGE) return new AppError('PAYLOAD_TOO_LARGE');
  if (status === ERROR_CODES.UNSUPPORTED_MEDIA_TYPE) return new AppError('UNSUPPORTED_MEDIA_TYPE');
  if (typeof status === 'number' && status >= 400 && status < 500) return new AppError('BAD_REQUEST');
  return new AppError('INTERNAL_ERROR');
}

const slug = (code: ErrorCode) => code.toLowerCase().replaceAll('_', '-');

export const errorHandler =
  (publicUrl: string, logger: Logger, record?: (failure: Failure) => Promise<void>): ErrorRequestHandler =>
  (error, req, res, next) => {
    const appError = toAppError(error);
    const requestId = String(res.locals.requestId);
    if (appError.status >= 500) {
      // une base pas prête est un état attendu, sondé en boucle : avertissement, pas erreur
      const level = appError.code === 'NOT_READY' ? 'warn' : 'error';
      logger[level]({ err: error, requestId, code: appError.code }, 'requête en échec');
      // Sans attendre : la réponse ne dépend pas du journal. Le motif de la route, pas l'adresse saisie.
      if (appError.code !== 'NOT_READY') {
        const pattern = (req.route as { path?: string } | undefined)?.path;
        void record?.({ status: appError.status, path: pattern ?? req.path, error, requestId });
      }
    }
    if (res.headersSent) return next(error);

    const { detail, errors, details, retryAfterSeconds } = appError.options;
    if (retryAfterSeconds !== undefined) res.setHeader('Retry-After', retryAfterSeconds);
    const problem: Problem = {
      type: `${publicUrl.replace(/\/$/, '')}/problems/${slug(appError.code)}`,
      title: TITLES[appError.code],
      status: appError.status,
      code: appError.code,
      requestId,
      ...(detail && { detail }),
      ...(errors && { errors }),
      ...(details && { details }),
      ...(retryAfterSeconds !== undefined && { retryAfterSeconds }),
    };
    res.status(appError.status).type('application/problem+json').json(problem);
  };
