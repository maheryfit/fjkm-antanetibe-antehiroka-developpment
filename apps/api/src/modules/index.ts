import type { RouteDef } from '../http/routes.js';
import { passwordRoutes } from './auth/password-routes.js';
import { createPasswordService, type PasswordDependencies } from './auth/password-service.js';
import { authRoutes } from './auth/routes.js';
import { createAuthService } from './auth/service.js';

export type ModuleDependencies = PasswordDependencies;

/** Toutes les routes métier de l'API. */
export function createModules(deps: ModuleDependencies): RouteDef[] {
  return [...authRoutes(createAuthService(deps), deps.config), ...passwordRoutes(createPasswordService(deps))];
}
