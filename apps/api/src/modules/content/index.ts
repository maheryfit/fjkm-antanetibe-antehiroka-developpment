import { asc } from 'drizzle-orm';
import { personGroups } from '../../db/schema/index.js';
import { route, type RouteDef } from '../../http/routes.js';
import type { ResourceDef } from './definition.js';
import { departmentsDef } from './resources/departments.js';
import { jubileesDef } from './resources/jubilees.js';
import { pastorsDef } from './resources/pastors.js';
import { personsDef } from './resources/persons.js';
import { entriesDef, timelineRoutes } from './resources/timelines.js';
import { resourceRoutes } from './routes.js';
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

const RESOURCES: ResourceDef[] = [personsDef, pastorsDef, departmentsDef, jubileesDef, entriesDef('town-church'), entriesDef('building')];

export function contentRoutes(deps: ContentDependencies): RouteDef[] {
  return [
    ...RESOURCES.flatMap((def) => resourceRoutes(def, createResourceService(def, deps))),
    ...groupRoutes(deps),
    ...timelineRoutes(deps.db),
  ];
}
