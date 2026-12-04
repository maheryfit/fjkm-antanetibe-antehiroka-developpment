import express, { type RequestHandler } from 'express';
import { AppError } from '../lib/errors.js';

const hasBody = (headers: Record<string, unknown>) =>
  headers['transfer-encoding'] !== undefined || Number(headers['content-length'] ?? 0) > 0;

/** JSON uniquement : un formulaire HTML classique ne peut pas forger une écriture. */
export function jsonBody(limit: number, multipartPaths: readonly string[] = []): RequestHandler[] {
  const onlyJson: RequestHandler = (req, _res, next) => {
    // Les routes de téléversement, protégées par le jeton CSRF, lisent leur formulaire elles-mêmes.
    const expected = req.method === 'POST' && multipartPaths.includes(req.path) ? 'multipart/form-data' : 'application/json';
    if (hasBody(req.headers) && !req.is(expected)) throw new AppError('UNSUPPORTED_MEDIA_TYPE');
    next();
  };
  return [onlyJson, express.json({ limit })];
}
