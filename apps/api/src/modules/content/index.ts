import { asc } from 'drizzle-orm';
import { personGroups } from '../../db/schema/index.js';
import { route, type RouteDef } from '../../http/routes.js';
import { groupAdminRoutes } from './groups-admin.js';
import { RESOURCES } from './resources/all.js';
import { timelineRoutes } from './resources/timelines.js';
import { resourceRoutes } from './routes.js';
import { timelineAdminRoutes } from './timeline-admin.js';
import { createResourceService, type ContentDependencies } from './service.js';

/** Les groupes d'olona sont un référentiel : lecture seule, avec le droit de lire les olona. */
const groupRoutes = ({ db }: ContentDependencies): RouteDef[] => [
  route({
    method: 'get',
    path: '/groups',
    access: { module: 'olona', action: 'view' },
    handler: async () => ({
      data: await db.select({ id: personGroups.id, slug: personGroups.slug, title: personGroups.title }).from(personGroups).orderBy(asc(personGroups.sortOrder)),
    }),
  }),
];


export function contentRoutes(deps: ContentDependencies): RouteDef[] {
  return [
    ...RESOURCES.flatMap((def) => resourceRoutes(def, createResourceService(def, deps))),
    ...groupRoutes(deps),
    ...groupAdminRoutes(deps),
    ...timelineRoutes(deps.db),
    ...timelineAdminRoutes(deps),
  ];
}
