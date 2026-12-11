import { auditQuerySchema, connectionLogQuerySchema, errorLogQuerySchema, errorResolveSchema, idParamsSchema } from '@fjkm/contracts';
import { route, type RouteDef } from '../../http/routes.js';
import type { createLogService } from './service.js';

const csv = (name: string, body: string) => ({ text: { body, contentType: 'text/csv; charset=utf-8', filename: name } });

export function logRoutes(service: ReturnType<typeof createLogService>): RouteDef[] {
  const view = { module: 'logs', action: 'view' } as const;
  return [
    route({ method: 'get', path: '/logs/connections', access: view, query: connectionLogQuerySchema, handler: async ({ query }) => service.connections(query) }),
    route({ method: 'get', path: '/logs/connections/export', access: view, query: connectionLogQuerySchema, handler: async ({ query }) => csv('connections.csv', await service.exportConnections(query)) }),
    route({ method: 'get', path: '/audit', access: view, query: auditQuerySchema, handler: async ({ query }) => service.audits(query) }),
    route({ method: 'get', path: '/logs/errors', access: view, query: errorLogQuerySchema, handler: async ({ query }) => service.errors(query) }),
    route({ method: 'get', path: '/logs/errors/export', access: view, query: errorLogQuerySchema, handler: async ({ query }) => csv('errors.csv', await service.exportErrors(query)) }),
    route({
      method: 'patch',
      path: '/logs/errors/:id',
      access: { module: 'logs', action: 'edit' },
      params: idParamsSchema,
      body: errorResolveSchema,
      handler: async (context) => ({
        data: await service.resolve(context.auth, context.params.id, context.body.resolved, { ip: context.ip, requestId: context.requestId }),
      }),
    }),
  ];
}
