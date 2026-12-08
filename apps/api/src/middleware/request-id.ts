import type { RequestHandler } from 'express';
import { isRequestId, newId } from '../lib/ids.js';

/** Reprend le X-Request-Id entrant seulement s'il est un ULID ; sinon en génère un. */
export const requestId: RequestHandler = (req, res, next) => {
  const incoming = req.get('x-request-id');
  const id = isRequestId(incoming) ? incoming : newId();
  res.locals.requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
};
