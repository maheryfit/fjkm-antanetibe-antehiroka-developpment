import { idParamsSchema, userCreateSchema, userListQuerySchema, userPatchSchema, type UserDto } from '@fjkm/contracts';
import { ifMatch } from '../../http/if-match.js';
import { route, type Context, type RouteDef } from '../../http/routes.js';
import type { UserService } from './service.js';

const metaOf = (context: Context<unknown, unknown, unknown>) => ({ ip: context.ip, requestId: context.requestId });
const may = (action: 'view' | 'create' | 'edit' | 'delete') => ({ module: 'mpampiasa', action }) as const;
const versioned = (user: UserDto) => ({ data: user, etag: user.version });

export function userRoutes(service: UserService): RouteDef[] {
  return [
    route({
      method: 'get',
      path: '/users',
      access: may('view'),
      query: userListQuerySchema,
      handler: async ({ query }) => service.list(query),
    }),
    route({
      method: 'post',
      path: '/users',
      idempotent: true,
      access: may('create'),
      body: userCreateSchema,
      handler: async (context) => ({ status: 201, ...versioned(await service.create(context.auth, context.body, metaOf(context))) }),
    }),
    route({
      method: 'get',
      path: '/users/:id',
      access: may('view'),
      params: idParamsSchema,
      handler: async ({ params }) => versioned(await service.get(params.id)),
    }),
    route({
      method: 'patch',
      path: '/users/:id',
      access: may('edit'),
      params: idParamsSchema,
      body: userPatchSchema,
      handler: async (context) =>
        versioned(await service.update(context.auth, context.params.id, ifMatch(context.req), context.body, metaOf(context))),
    }),
    route({
      method: 'delete',
      path: '/users/:id',
      access: may('delete'),
      params: idParamsSchema,
      handler: async (context) => {
        await service.remove(context.auth, context.params.id, ifMatch(context.req), metaOf(context));
        return undefined;
      },
    }),
    route({
      method: 'post',
      path: '/users/:id/restore',
      access: may('delete'),
      params: idParamsSchema,
      handler: async (context) => versioned(await service.restore(context.auth, context.params.id, metaOf(context))),
    }),
    route({
      method: 'post',
      path: '/users/:id/invitation',
      access: may('edit'),
      params: idParamsSchema,
      handler: async (context) => {
        await service.resendInvitation(context.auth, context.params.id, metaOf(context));
        return undefined;
      },
    }),
    route({
      method: 'post',
      path: '/users/:id/revoke-sessions',
      access: may('edit'),
      params: idParamsSchema,
      handler: async (context) => {
        await service.revokeSessions(context.auth, context.params.id, metaOf(context));
        return undefined;
      },
    }),
  ];
}
