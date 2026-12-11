import type { RouteDef } from '../http/routes.js';
import type { Revalidator } from '../lib/revalidate.js';
import { analyticsRoutes } from './analytics/routes.js';
import { createAnalyticsService } from './analytics/service.js';
import { passwordRoutes } from './auth/password-routes.js';
import { createPasswordService, type PasswordDependencies } from './auth/password-service.js';
import { authRoutes } from './auth/routes.js';
import { openApiRoutes } from '../openapi/route.js';
import { logRoutes } from './logs/routes.js';
import { createLogService } from './logs/service.js';
import { createAuthService } from './auth/service.js';
import { publicCoreRoutes } from './public/routes.js';
import { contentRoutes } from './content/index.js';
import { mediaFileRoutes, mediaUploadRoutes } from './media/routes.js';
import { monitoringRoutes } from './monitoring/routes.js';
import { createMonitor } from './monitoring/runner.js';
import { createMonitoringService } from './monitoring/service.js';
import { createMediaService } from './media/service.js';
import { translationRoutes } from './translations/routes.js';
import { roleRoutes } from './roles/routes.js';
import { createRoleService } from './roles/service.js';
import { userRoutes } from './users/routes.js';
import { createUserService } from './users/service.js';

export type ModuleDependencies = PasswordDependencies & { revalidator: Revalidator };

/** Toutes les routes métier de l'API. */
export function createModules(deps: ModuleDependencies): RouteDef[] {
  const auth = createAuthService(deps);
  const routes: RouteDef[] = [
    ...authRoutes(auth, deps.config),
    ...passwordRoutes(createPasswordService(deps, auth)),
    ...userRoutes(createUserService(deps)),
    ...roleRoutes(createRoleService(deps)),
    ...contentRoutes(deps),
    ...analyticsRoutes(createAnalyticsService(deps)),
    ...translationRoutes(deps.db),
    ...logRoutes(createLogService(deps)),
    ...monitoringRoutes(createMonitoringService(deps), createMonitor(deps)),
    ...publicCoreRoutes(deps.config, deps.db),
    ...mediaFileRoutes(deps.config),
    ...mediaUploadRoutes(createMediaService(deps)),
  ];
  // Décrit toutes les routes ci-dessus, lues au moment de la requête.
  routes.push(...openApiRoutes(deps.config, () => routes));
  return routes;
}
