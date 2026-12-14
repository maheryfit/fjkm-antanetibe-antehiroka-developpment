import { monthQuerySchema, yearsQuerySchema } from '@fjkm/contracts';
import { route, type RouteDef } from '../../http/routes.js';
import type { AnalyticsService } from './service.js';

const view = { module: 'dashboard', action: 'view' } as const;

/** Lectures du tableau de bord (MySQL seulement) et synchronisation manuelle avec GA4. */
export function analyticsRoutes(service: AnalyticsService): RouteDef[] {
  return [
    route({ method: 'get', path: '/analytics/overview', access: view, query: monthQuerySchema, handler: async (c) => ({ data: await service.overview(c.query.month) }) }),
    route({ method: 'get', path: '/analytics/countries', access: view, query: monthQuerySchema, handler: async (c) => ({ data: await service.countries(c.query.month) }) }),
    route({ method: 'get', path: '/analytics/pages-heatmap', access: view, query: monthQuerySchema, handler: async (c) => ({ data: await service.pagesHeatmap(c.query.month) }) }),
    route({ method: 'get', path: '/analytics/pages-engagement', access: view, query: monthQuerySchema, handler: async (c) => ({ data: await service.pagesEngagement(c.query.month) }) }),
    route({ method: 'get', path: '/analytics/monthly', access: view, query: yearsQuerySchema, handler: async (c) => ({ data: await service.monthly(c.query.years) }) }),
    route({ method: 'get', path: '/analytics/buttons', access: view, query: monthQuerySchema, handler: async (c) => ({ data: await service.buttons(c.query.month) }) }),
    route({ method: 'get', path: '/analytics/status', access: view, handler: async () => ({ data: await service.status() }) }),
    route({
      method: 'post',
      path: '/analytics/sync',
      access: { module: 'dashboard', action: 'edit' },
      limit: 'actions',
      handler: async (c) => ({ status: 202, data: await service.startSync(c.auth, { ip: c.ip, requestId: c.requestId }) }),
    }),
  ];
}
