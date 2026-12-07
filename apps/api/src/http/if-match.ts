import type { Request } from 'express';
import { AppError } from '../lib/errors.js';

/** Version annoncée par `If-Match: "<version>"` : absente ⇒ 428, illisible ⇒ 412. */
export function ifMatch(req: Request): number {
  const header = req.get('if-match');
  if (!header) throw new AppError('PRECONDITION_REQUIRED');
  const version = Number(header.replaceAll('"', ''));
  if (!Number.isInteger(version)) throw new AppError('CONFLICT_VERSION');
  return version;
}
