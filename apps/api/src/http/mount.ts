import cookieParser from 'cookie-parser';
import type { RequestHandler, Response, Router } from 'express';
import type { Config } from '../config/env.js';
import type { Database } from '../db/client.js';
import type { Clock } from '../lib/clock.js';
import { AppError } from '../lib/errors.js';
import { authOf, authenticate } from '../middleware/authenticate.js';
import { authorize, type PermissionCache } from '../middleware/authorize.js';
import { requireCsrfToken } from '../middleware/csrf.js';
import { requireOrigin } from '../middleware/origin.js';
import { byAddress, bySession } from '../middleware/rate-limit.js';
import { validate } from '../middleware/validate.js';
import type { Context, Reply, RouteDef } from './routes.js';

export interface MountDependencies {
  config: Config;
  db: Database;
  clock: Clock;
  permissions: PermissionCache;
}

const SAFE_METHODS = new Set(['get']);

const sendFile = (res: Response, { root, name, headers }: NonNullable<Reply['file']>) =>
  new Promise<void>((resolve, reject) => {
    res.sendFile(name, { root, headers }, (error) => {
      if (!error) resolve();
      else reject(res.headersSent ? error : new AppError('NOT_FOUND', { cause: error }));
    });
  });

/** Seul endroit qui enregistre des routes : la chaîne de contrôle découle de la déclaration. */
export function mount(router: Router, definitions: readonly RouteDef[], deps: MountDependencies): void {
  const { config, db, clock, permissions } = deps;
  const parseCookies = cookieParser();
  const origin = requireOrigin(config.security.allowedOrigins);
  const session = authenticate(config, db, clock);
  const csrf = requireCsrfToken(config);
  const addressLimit = byAddress(config.rate.auth);
  const sessionLimit = bySession(config.rate.private);
  const publicLimit = byAddress(config.rate.private);

  for (const def of definitions) {
    const unsafe = !SAFE_METHODS.has(def.method);
    const chain: RequestHandler[] = [parseCookies];
    if (def.limit === 'auth') chain.push(addressLimit);
    if (def.limit === 'private' && def.access === 'public') chain.push(publicLimit);
    if (unsafe) chain.push(origin);
    if (def.access !== 'public') {
      chain.push(session);
      if (def.limit !== 'auth') chain.push(sessionLimit);
      if (unsafe && def.csrf !== 'origin-only') chain.push(csrf);
      if (def.access !== 'session') chain.push(authorize(permissions, def.access.module, def.access.action));
    }

    router[def.method](def.path, ...chain, async (req, res) => {
      const context: Context = {
        params: validate(def.params, req.params),
        query: validate(def.query, req.query),
        body: validate(def.body, req.body ?? {}),
        auth: authOf(res),
        req,
        res,
        ip: req.ip ?? '',
        userAgent: req.get('user-agent')?.slice(0, 255) ?? null,
        requestId: String(res.locals.requestId),
      };
      const reply = await def.handler(context);
      if (reply?.file) {
        await sendFile(res, reply.file);
        return;
      }
      if (!reply || (reply.data === undefined && reply.meta === undefined)) {
        res.status(reply?.status ?? 204).end();
        return;
      }
      if (reply.etag !== undefined) res.setHeader('ETag', `"${reply.etag}"`);
      res.status(reply.status ?? 200).json({ data: reply.data, ...(reply.meta !== undefined && { meta: reply.meta }) });
    });
  }
}
