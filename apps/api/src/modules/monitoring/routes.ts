import { monitorIncidentQuerySchema, monitorKeyParamsSchema, monitorResponseTimesQuerySchema, monitorSettingsSchema } from '@fjkm/contracts';
import { ifMatch } from '../../http/if-match.js';
import { route, type RouteDef } from '../../http/routes.js';
import type { Monitor } from './runner.js';
import type { MonitoringService } from './service.js';

const view = { module: 'monitor', action: 'view' } as const;
const edit = { module: 'monitor', action: 'edit' } as const;

export function monitoringRoutes(service: MonitoringService, monitor: Monitor): RouteDef[] {
  const settingsReply = ({ value, version }: Awaited<ReturnType<MonitoringService['settings']>>) => ({ data: value, meta: { version }, etag: version });
  return [
    route({ method: 'get', path: '/monitoring/summary', access: view, handler: async () => ({ data: await service.summary() }) }),
    route({ method: 'get', path: '/monitoring/days', access: view, handler: async () => ({ data: await service.days() }) }),
    route({ method: 'get', path: '/monitoring/response-times', access: view, query: monitorResponseTimesQuerySchema, handler: async ({ query }) => ({ data: await service.responseTimes(query.range) }) }),
    route({ method: 'get', path: '/monitoring/checks', access: view, handler: async () => ({ data: await service.checks() }) }),
    route({
      method: 'post',
      path: '/monitoring/checks/:key/run',
      access: edit,
      limit: 'actions',
      params: monitorKeyParamsSchema,
      handler: async ({ params }) => {
        await monitor.runOne(params.key);
        return { data: await service.check(params.key) };
      },
    }),
    route({ method: 'get', path: '/monitoring/incidents', access: view, query: monitorIncidentQuerySchema, handler: async ({ query }) => service.incidents(query) }),
    route({ method: 'get', path: '/monitoring/settings', access: view, handler: async () => settingsReply(await service.settings()) }),
    route({
      method: 'put',
      path: '/monitoring/settings',
      access: edit,
      body: monitorSettingsSchema,
      handler: async (context) =>
        settingsReply(await service.updateSettings(context.auth, ifMatch(context.req), context.body, { ip: context.ip, requestId: context.requestId })),
    }),
  ];
}
