import { route, type RouteDef } from '../../http/routes.js';
import type { Database } from '../../db/client.js';
import { translationCoverage } from './coverage.js';

export function translationRoutes(db: Database): RouteDef[] {
  return [
    route({
      method: 'get',
      path: '/translations/coverage',
      access: { module: 'fiteny', action: 'view' },
      handler: async () => ({ data: await translationCoverage(db) }),
    }),
  ];
}
