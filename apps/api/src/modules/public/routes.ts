import { publicQuerySchema } from '@fjkm/contracts';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { route, type RouteDef } from '../../http/routes.js';
import { resolveLocale } from './locale.js';
import { createPublicService, sourceMeta } from './service.js';

/** Routes publiques communes à toutes les lectures : lecture seule, sans session, limitées par adresse, mises en cache. */
export const publicRoute = (config: Config, def: Pick<RouteDef, 'path'> & { handler: RouteDef['handler'] }): RouteDef =>
  route({ method: 'get', access: 'public', limit: 'public', query: publicQuerySchema, ...def });

export const cacheOf = (config: Config) => ({ maxAge: config.publicApi.maxAgeSeconds, stale: config.publicApi.staleSeconds });

export function publicCoreRoutes(config: Config, db: Database): RouteDef[] {
  const service = createPublicService({ db, config });
  const cache = cacheOf(config);
  return [
    publicRoute(config, { path: '/public/languages', handler: async () => ({ data: await service.languages(), cache }) }),
    publicRoute(config, {
      path: '/public/site',
      handler: async ({ query }) => {
        const resolved = await resolveLocale(db, (query as { lang?: unknown }).lang);
        return { data: await service.site(), meta: sourceMeta(resolved), cache, language: resolved.source.code };
      },
    }),
    publicRoute(config, {
      path: '/public/sitemap',
      handler: async () => ({ data: await service.sitemap(), cache }),
    }),
  ];
}
