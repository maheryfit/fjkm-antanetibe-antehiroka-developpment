import type { RouteDef } from '../http/routes.js';
import type { Revalidator } from '../lib/revalidate.js';
import { analyticsRoutes } from './analytics/routes.js';
import { createAnalyticsService, type AnalyticsService } from './analytics/service.js';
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
import { createGlossaryService } from './glossary/service.js';
import { glossaryRoutes } from './glossary/routes.js';
import { createLanguageService } from './languages/service.js';
import { languageRoutes } from './languages/routes.js';
import { translationRoutes } from './translations/routes.js';
import { roleRoutes } from './roles/routes.js';
import { createRoleService } from './roles/service.js';
import { userRoutes } from './users/routes.js';
import { createUserService } from './users/service.js';

/** `analytics` : service déjà construit (cache partagé avec la tâche de nuit) ; absent, il est créé ici avec un cache en mémoire. */
export type ModuleDependencies = PasswordDependencies & { revalidator: Revalidator; analytics?: AnalyticsService };

/** Toutes les routes métier de l'API. */
export function createModules(deps: ModuleDependencies): RouteDef[] {
  const auth = createAuthService(deps);
  const routes: RouteDef[] = [
    ...authRoutes(auth, deps.config),
    ...passwordRoutes(createPasswordService(deps, auth)),
    ...userRoutes(createUserService(deps)),
    ...roleRoutes(createRoleService(deps)),
    ...contentRoutes(deps),
    ...analyticsRoutes(deps.analytics ?? createAnalyticsService(deps)),
    ...translationRoutes(deps),
    ...languageRoutes(createLanguageService(deps)),
    ...glossaryRoutes(createGlossaryService(deps)),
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
