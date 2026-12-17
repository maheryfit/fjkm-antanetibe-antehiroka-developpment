import { idParamsSchema, MODULE_ACTIONS, MODULES, permissionsSchema, roleCreateSchema, rolePatchSchema } from '@fjkm/contracts';
import { route, type Context, type RouteDef } from '../../http/routes.js';
import type { RoleService } from './service.js';

const metaOf = (context: Context<unknown, unknown, unknown>) => ({ ip: context.ip, requestId: context.requestId });
const may = (action: 'view' | 'create' | 'edit' | 'delete') => ({ module: 'mpampiasa', action }) as const;

export function roleRoutes(service: RoleService): RouteDef[] {
  return [
    route({ method: 'get', path: '/roles', access: may('view'), handler: async () => ({ data: await service.list() }) }),
    route({
      method: 'post',
      path: '/roles',
      idempotent: true,
      access: may('create'),
      body: roleCreateSchema,
      handler: async (context) => ({ status: 201, data: await service.create(context.auth, context.body, metaOf(context)) }),
    }),
    route({
      method: 'patch',
      path: '/roles/:id',
      access: may('edit'),
      params: idParamsSchema,
      body: rolePatchSchema,
      handler: async (context) => ({ data: await service.update(context.auth, context.params.id, context.body, metaOf(context)) }),
    }),
    route({
      method: 'put',
      path: '/roles/:id/permissions',
      access: may('edit'),
      params: idParamsSchema,
      body: permissionsSchema,
      handler: async (context) => ({
        data: await service.setPermissions(context.auth, context.params.id, context.body.permissions, metaOf(context)),
      }),
    }),
    route({
      method: 'delete',
      path: '/roles/:id',
      access: may('delete'),
      params: idParamsSchema,
      handler: async (context) => {
        await service.remove(context.auth, context.params.id, metaOf(context));
        return undefined;
      },
    }),
    route({
      method: 'get',
      path: '/permissions/catalog',
      access: may('view'),
      // Les libellés viennent des messages d'interface : le serveur ne donne que les identifiants.
      handler: async () => ({ data: MODULES.map((id) => ({ id, actions: MODULE_ACTIONS[id] })) }),
    }),
  ];
}
