import { glossaryCreateSchema, glossaryPatchSchema, glossaryQuerySchema, idParamsSchema } from '@fjkm/contracts';
import { route, type Context, type RouteDef } from '../../http/routes.js';
import type { GlossaryService } from './service.js';

const metaOf = (context: Context<unknown, unknown, unknown>) => ({ ip: context.ip, requestId: context.requestId });

/** Glossaire (API.md §5.4) : lecture avec `fiteny:view`, écriture avec `fiteny:edit`. */
export function glossaryRoutes(service: GlossaryService): RouteDef[] {
  return [
    route({ method: 'get', path: '/glossary', access: { module: 'fiteny', action: 'view' }, query: glossaryQuerySchema, handler: async ({ query }) => ({ data: await service.list(query) }) }),
    route({
      method: 'post',
      path: '/glossary',
      idempotent: true,
      access: { module: 'fiteny', action: 'edit' },
      body: glossaryCreateSchema,
      handler: async (context) => ({ status: 201, data: await service.create(context.auth, context.body, metaOf(context)) }),
    }),
    route({
      method: 'patch',
      path: '/glossary/:id',
      access: { module: 'fiteny', action: 'edit' },
      params: idParamsSchema,
      body: glossaryPatchSchema,
      handler: async (context) => ({ data: await service.update(context.auth, context.params.id, context.body, metaOf(context)) }),
    }),
    route({
      method: 'delete',
      path: '/glossary/:id',
      access: { module: 'fiteny', action: 'edit' },
      params: idParamsSchema,
      handler: async (context) => {
        await service.remove(context.auth, context.params.id, metaOf(context));
        return undefined;
      },
    }),
  ];
}
