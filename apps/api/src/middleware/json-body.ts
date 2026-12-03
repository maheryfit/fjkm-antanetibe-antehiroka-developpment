import express, { type RequestHandler } from 'express';
import { AppError } from '../lib/errors.js';

const hasBody = (headers: Record<string, unknown>) =>
  headers['transfer-encoding'] !== undefined || Number(headers['content-length'] ?? 0) > 0;

/** JSON uniquement : un formulaire HTML classique ne peut pas forger une écriture. */
export function jsonBody(limit: number): RequestHandler[] {
  const onlyJson: RequestHandler = (req, _res, next) => {
    if (hasBody(req.headers) && !req.is('application/json')) throw new AppError('UNSUPPORTED_MEDIA_TYPE');
    next();
  };
  return [onlyJson, express.json({ limit })];
}
