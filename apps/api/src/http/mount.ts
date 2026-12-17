import cookieParser from 'cookie-parser';
import type { RequestHandler, Response, Router } from 'express';
import type { Config } from '../config/env.js';
import type { Logger } from 'pino';
import type { Database } from '../db/client.js';
import type { Clock } from '../lib/clock.js';
import { AppError } from '../lib/errors.js';
import { authOf, authenticate } from '../middleware/authenticate.js';
import { authorize, authorizeAny, type PermissionCache } from '../middleware/authorize.js';
import { requireCsrfToken } from '../middleware/csrf.js';
import { requireOrigin } from '../middleware/origin.js';
import { byAddress, bySession, byUser } from '../middleware/rate-limit.js';
import { multipartBody } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { createIdempotency, fingerprintOf, idempotencyKeyOf, REPLAYED_HEADER } from './idempotency.js';
import type { Context, Reply, RouteDef } from './routes.js';

export interface MountDependencies {
  config: Config;
  db: Database;
  clock: Clock;
  permissions: PermissionCache;
  logger?: Logger | undefined;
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
  const idempotency = createIdempotency({ config, db, clock, logger: deps.logger });
  const parseCookies = cookieParser();
  const origin = requireOrigin(config.security.allowedOrigins);
  const session = authenticate(config, db, clock);
  const csrf = requireCsrfToken(config);
  const addressLimit = byAddress(config.rate.auth);
  const sessionLimit = bySession(config.rate.private);
  const publicLimit = byAddress(config.rate.private);
  const uploadLimit = byUser(config.rate.upload);
  const actionsLimit = byUser(config.rate.actions);
  const readLimit = byAddress(config.rate.public);
  const upload = multipartBody(config.upload.maxBytes);

  for (const def of definitions) {
    const unsafe = !SAFE_METHODS.has(def.method);
    const chain: RequestHandler[] = [parseCookies];
    if (def.limit === 'auth') chain.push(addressLimit);
    if (def.limit === 'private' && def.access === 'public') chain.push(publicLimit);
    if (def.limit === 'public') chain.push(readLimit);
    if (unsafe) chain.push(origin);
    if (def.access !== 'public') {
      chain.push(session);
      if (def.limit !== 'auth') chain.push(sessionLimit);
      if (def.limit === 'upload') chain.push(uploadLimit);
      if (def.limit === 'actions') chain.push(actionsLimit);
      if (unsafe && def.csrf !== 'origin-only') chain.push(csrf);
      if (def.access !== 'session') {
        chain.push(
          'module' in def.access
            ? authorize(permissions, def.access.module, def.access.action)
            : authorizeAny(permissions, def.access.anyModule, def.access.action),
        );
      }
    }
    if (def.multipart) chain.push(upload);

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
      // Une création rejouable avec la même clé ne s'exécute qu'une fois : la suivante reçoit la même réponse.
      const key = def.idempotent ? idempotencyKeyOf(req) : undefined;
      let reply: Reply | undefined;
      if (key) {
        const outcome = await idempotency.run(context.auth.userId, key, await fingerprintOf(def, context), () => def.handler(context));
        reply = outcome.reply;
        if (outcome.replayed) res.setHeader(REPLAYED_HEADER, 'true');
      } else {
        reply = await def.handler(context);
      }
      if (reply?.cache) res.setHeader('Cache-Control', `public, max-age=${reply.cache.maxAge}, stale-while-revalidate=${reply.cache.stale}`);
      if (reply?.language) res.setHeader('Content-Language', reply.language);
      if (reply?.raw !== undefined) {
        res.status(reply.status ?? 200).json(reply.raw);
        return;
      }
      if (reply?.text) {
        res.attachment(reply.text.filename).type(reply.text.contentType).send(reply.text.body);
        return;
      }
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
