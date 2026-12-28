import { publicQuerySchema } from '@fjkm/contracts';
import { z } from 'zod';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { route, type RouteDef } from '../../http/routes.js';
import { createPublicContent, type Read } from './content.js';
import { resolveLocale } from './locale.js';
import { createPublicService, sourceMeta } from './service.js';

const slug = z.strictObject({ slug: z.string().max(120) });
const timelineKey = z.strictObject({ key: z.string().max(30) });
const entryParams = z.strictObject({ key: z.string().max(30), id: z.string().max(26) });

/** Lectures publiques : sans session, limitées par adresse, mises en cache, en lecture seule. */
export function publicCoreRoutes(config: Config, db: Database): RouteDef[] {
  const service = createPublicService({ db, config });
  const content = createPublicContent({ db, config });
  const cache = { maxAge: config.publicApi.maxAgeSeconds, stale: config.publicApi.staleSeconds };
  const base = { method: 'get', access: 'public', limit: 'public', query: publicQuerySchema } as const;
  const localeOf = (query: { lang?: unknown }) => resolveLocale(db, query.lang);
  const read = <T>(result: Read<T>) => ({ data: result.data, meta: result.meta, cache, ...(result.language !== undefined && { language: result.language }) });

  return [
    route({ ...base, path: '/public/languages', handler: async () => ({ data: await service.languages(), cache }) }),
    route({
      ...base,
      path: '/public/site',
      handler: async ({ query }) => {
        const resolved = await localeOf(query);
        return { data: await service.site(), meta: sourceMeta(resolved), cache, language: resolved.source.code };
      },
    }),
    route({ ...base, path: '/public/sitemap', handler: async () => ({ data: await service.sitemap(), cache }) }),
    route({ ...base, path: '/public/persons', handler: async ({ query }) => read(await content.persons(await localeOf(query))) }),
    route({ ...base, path: '/public/persons/:slug', params: slug, handler: async ({ query, params }) => read(await content.person(await localeOf(query), params.slug)) }),
    route({ ...base, path: '/public/pastors', handler: async ({ query }) => read(await content.pastors(await localeOf(query))) }),
    route({ ...base, path: '/public/musicians', handler: async ({ query }) => read(await content.musicians(await localeOf(query))) }),
    route({ ...base, path: '/public/timelines', handler: async ({ query }) => read(await content.timelines(await localeOf(query))) }),
    route({ ...base, path: '/public/timelines/:key', params: timelineKey, handler: async ({ query, params }) => read(await content.timeline(await localeOf(query), params.key)) }),
    route({ ...base, path: '/public/timelines/:key/entries/:id', params: entryParams, handler: async ({ query, params }) => read(await content.entry(await localeOf(query), params.key, params.id)) }),
    route({ ...base, path: '/public/departments', handler: async ({ query }) => read(await content.departments(await localeOf(query))) }),
    route({ ...base, path: '/public/departments/:slug', params: slug, handler: async ({ query, params }) => read(await content.department(await localeOf(query), params.slug)) }),
    route({ ...base, path: '/public/jubilees', handler: async ({ query }) => read(await content.jubilees(await localeOf(query))) }),
    route({ ...base, path: '/public/places', handler: async ({ query }) => read(await content.places(await localeOf(query))) }),
    route({ ...base, path: '/public/places/main', handler: async ({ query }) => read(await content.mainPlace(await localeOf(query))) }),
  ];
}
