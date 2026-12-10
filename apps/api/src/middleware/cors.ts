import type { RequestHandler } from 'express';
import type { Config } from '../config/env.js';
import { HTTP_STATUS } from '../lib/http-status.js';

type Security = Pick<Config['security'], 'corsOrigins' | 'corsMaxAgeSeconds' | 'corsMethods' | 'corsAllowedHeaders' | 'corsExposedHeaders'>;

const list = (items: readonly string[]) => items.join(', ');
const tokens = (value: string | undefined) => (value ?? '').split(',').map((item) => item.trim().toLowerCase()).filter(Boolean);

/**
 * CORS à liste blanche exacte (AUTH §9.2). Vide ⇒ aucun en-tête Access-Control-*.
 * L'origine est renvoyée telle quelle et seulement si elle figure dans la liste (jamais « * » avec des cookies) ;
 * méthodes et en-têtes sont une liste fixe, jamais le reflet de la demande ; `Vary: Origin` garde les caches honnêtes.
 * Une requête préliminaire refusée reçoit 204 sans en-tête CORS : le navigateur bloque, aucune route n'est atteinte.
 */
export const cors = ({ corsOrigins, corsMaxAgeSeconds, corsMethods, corsAllowedHeaders, corsExposedHeaders }: Security): RequestHandler => {
  if (corsOrigins.length === 0) return (_req, _res, next) => next();
  const origins = new Set(corsOrigins);
  const methods = new Set<string>(corsMethods);
  const headers = new Set(corsAllowedHeaders.map((name) => name.toLowerCase()));

  return (req, res, next) => {
    res.vary('Origin');
    const origin = req.get('origin');
    const preflight = req.method === 'OPTIONS' && req.get('access-control-request-method') !== undefined;
    const allowedOrigin = origin !== undefined && origins.has(origin);

    if (allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      if (!preflight) res.setHeader('Access-Control-Expose-Headers', list(corsExposedHeaders));
    }
    if (!preflight) return next();

    const method = (req.get('access-control-request-method') ?? '').toUpperCase();
    const asked = tokens(req.get('access-control-request-headers'));
    if (allowedOrigin && methods.has(method) && asked.every((name) => headers.has(name))) {
      res.setHeader('Access-Control-Allow-Methods', list(corsMethods));
      res.setHeader('Access-Control-Allow-Headers', list(corsAllowedHeaders));
      res.setHeader('Access-Control-Max-Age', String(corsMaxAgeSeconds));
    } else {
      // Refus : on retire ce qui laisserait croire à un accord.
      res.removeHeader('Access-Control-Allow-Origin');
      res.removeHeader('Access-Control-Allow-Credentials');
    }
    res.status(HTTP_STATUS.noContent).end();
  };
};
