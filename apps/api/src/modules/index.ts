import type { Logger } from 'pino';
import type { RouteDef } from '../http/routes.js';
import { authRoutes } from './auth/routes.js';
import { createAuthService, type AuthDependencies } from './auth/service.js';

export type ModuleDependencies = AuthDependencies & { logger: Logger };

/** Toutes les routes métier de l'API. */
export function createModules(deps: ModuleDependencies): RouteDef[] {
  return [...authRoutes(createAuthService(deps), deps.config)];
}
