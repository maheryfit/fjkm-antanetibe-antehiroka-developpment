import { idParamsSchema } from '@fjkm/contracts';
import { ifMatch } from '../../http/if-match.js';
import { route, type Context, type RouteDef } from '../../http/routes.js';
import type { Input, ResourceDef } from './definition.js';
import type { ResourceService } from './service.js';

const metaOf = (context: Context<unknown, unknown, unknown>) => ({ ip: context.ip, requestId: context.requestId });
const versioned = (dto: Input) => ({ data: dto, etag: dto.version as number });

/** Les huit routes de l'API.md §5, avec le droit du module de la ressource. */
export function resourceRoutes(def: ResourceDef, service: ResourceService): RouteDef[] {
  const may = (action: 'view' | 'create' | 'edit' | 'delete' | 'publish') => {
    const required = action === 'create' || action === 'delete' ? (def.actions?.[action] ?? action) : action;
    return { module: def.module, action: required } as const;
  };
  return [
    route({ method: 'get', path: def.path, access: may('view'), query: def.querySchema, handler: async ({ auth, query }) => service.list(auth, query as Input) }),
    route({
      method: 'post',
      path: def.path,
      idempotent: true,
      access: may('create'),
      body: def.createSchema,
      handler: async (context) => ({ status: 201, ...versioned(await service.create(context.auth, context.body as Input, metaOf(context))) }),
    }),
    route({
      method: 'get',
      path: `${def.path}/:id`,
      access: may('view'),
      params: idParamsSchema,
      handler: async ({ params }) => versioned(await service.get(params.id)),
    }),
    route({
      method: 'patch',
      path: `${def.path}/:id`,
      access: may('edit'),
      params: idParamsSchema,
      body: def.patchSchema,
      handler: async (context) => versioned(await service.update(context.auth, context.params.id, ifMatch(context.req), context.body as Input, metaOf(context))),
    }),
    route({
      method: 'delete',
      path: `${def.path}/:id`,
      access: may('delete'),
      params: idParamsSchema,
      handler: async (context) => {
        await service.remove(context.auth, context.params.id, ifMatch(context.req), metaOf(context));
        return undefined;
      },
    }),
    route({
      method: 'post',
      path: `${def.path}/:id/restore`,
      access: may('delete'),
      params: idParamsSchema,
      handler: async (context) => versioned(await service.restore(context.auth, context.params.id, metaOf(context))),
    }),
    route({
      method: 'post',
      path: `${def.path}/:id/publish`,
      access: may('publish'),
      params: idParamsSchema,
      handler: async (context) => versioned(await service.setStatus(context.auth, context.params.id, 'published', metaOf(context))),
    }),
    route({
      method: 'post',
      path: `${def.path}/:id/unpublish`,
      access: may('publish'),
      params: idParamsSchema,
      handler: async (context) => versioned(await service.setStatus(context.auth, context.params.id, 'draft', metaOf(context))),
    }),
  ];
}
