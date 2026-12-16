import { CONTENT_MODULES, translationBatchSchema, translationLocaleParamsSchema, translationQueueQuerySchema, translationSuggestSchema, translationTargetParamsSchema, translationWriteSchema, type ModuleId } from '@fjkm/contracts';
import { ifMatch } from '../../http/if-match.js';
import { route, type Context, type RouteDef } from '../../http/routes.js';
import type { ContentDependencies } from '../content/service.js';
import { translationCoverage } from './coverage.js';
import { createBatchRunner } from './batch.js';
import { createTranslationService } from './service.js';

const metaOf = (context: Context<unknown, unknown, unknown>) => ({ ip: context.ip, requestId: context.requestId });
/** Le module exact dépend de la fiche (une frise relève de `fiainana` ou de `fiangonana`) : le service le vérifie. */
const MODULES: readonly ModuleId[] = [...CONTENT_MODULES, 'toerana'];

export function translationRoutes(deps: ContentDependencies): RouteDef[] {
  const service = createTranslationService(deps);
  const batch = createBatchRunner({ service, config: deps.config, logger: deps.logger, clock: deps.clock });
  return [
    route({
      method: 'get',
      path: '/translations/batch-suggest',
      access: { module: 'fiteny', action: 'view' },
      handler: async () => ({ data: batch.status() }),
    }),
    route({
      method: 'post',
      path: '/translations/batch-suggest',
      access: { anyModule: MODULES, action: 'translate' },
      limit: 'actions',
      body: translationBatchSchema,
      handler: async (context) => ({ status: 202, data: await batch.start(context.auth, context.body, metaOf(context)) }),
    }),
    route({
      method: 'get',
      path: '/translations/coverage',
      access: { module: 'fiteny', action: 'view' },
      handler: async () => ({ data: await translationCoverage(deps.db) }),
    }),
    route({
      method: 'get',
      path: '/translations',
      access: { module: 'fiteny', action: 'view' },
      query: translationQueueQuerySchema,
      handler: async ({ query }) => service.queue(query),
    }),
    route({
      method: 'get',
      path: '/translations/:entityType/:entityId',
      access: { anyModule: MODULES, action: 'view' },
      params: translationTargetParamsSchema,
      handler: async ({ auth, params }) => ({ data: await service.detail(auth, params.entityType, params.entityId) }),
    }),
    route({
      method: 'put',
      path: '/translations/:entityType/:entityId/:locale',
      access: { anyModule: MODULES, action: 'translate' },
      params: translationLocaleParamsSchema,
      body: translationWriteSchema,
      handler: async (context) => {
        const { entityType, entityId, locale } = context.params;
        // `If-Match` n'est exigé que pour remplacer une traduction existante : le service le vérifie.
        const expected = context.req.get('if-match') === undefined ? undefined : ifMatch(context.req);
        const entry = await service.save(context.auth, entityType, entityId, locale, context.body.fields, expected, metaOf(context));
        return { data: entry, ...(entry.version !== null && { etag: entry.version }) };
      },
    }),
    route({
      method: 'get',
      path: '/translations/provider',
      access: { module: 'fiteny', action: 'view' },
      handler: async () => ({ data: await service.providerStatus() }),
    }),
    route({
      method: 'post',
      path: '/translations/:entityType/:entityId/:locale/suggest',
      access: { anyModule: MODULES, action: 'translate' },
      limit: 'actions',
      params: translationLocaleParamsSchema,
      body: translationSuggestSchema,
      handler: async (context) => {
        const { entityType, entityId, locale } = context.params;
        const expected = context.req.get('if-match') === undefined ? undefined : ifMatch(context.req);
        return { data: await service.suggest(context.auth, entityType, entityId, locale, context.body, expected, metaOf(context)) };
      },
    }),
    route({
      method: 'post',
      path: '/translations/:entityType/:entityId/:locale/approve',
      access: { anyModule: MODULES, action: 'publish' },
      params: translationLocaleParamsSchema,
      handler: async (context) => {
        const { entityType, entityId, locale } = context.params;
        const entry = await service.approve(context.auth, entityType, entityId, locale, metaOf(context));
        return { data: entry, ...(entry.version !== null && { etag: entry.version }) };
      },
    }),
    route({
      method: 'post',
      path: '/translations/:entityType/:entityId/:locale/unapprove',
      access: { anyModule: MODULES, action: 'publish' },
      params: translationLocaleParamsSchema,
      handler: async (context) => {
        const { entityType, entityId, locale } = context.params;
        const entry = await service.unapprove(context.auth, entityType, entityId, locale, metaOf(context));
        return { data: entry, ...(entry.version !== null && { etag: entry.version }) };
      },
    }),
    route({
      method: 'delete',
      path: '/translations/:entityType/:entityId/:locale',
      access: { anyModule: MODULES, action: 'translate' },
      params: translationLocaleParamsSchema,
      handler: async (context) => {
        const { entityType, entityId, locale } = context.params;
        await service.remove(context.auth, entityType, entityId, locale, metaOf(context));
        return undefined;
      },
    }),
  ];
}
