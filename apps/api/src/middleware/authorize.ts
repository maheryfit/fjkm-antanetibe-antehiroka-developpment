import { canDo, normalizeMatrix, type ActionId, type ModuleId, type PermissionMatrix } from '@fjkm/contracts';
import { eq } from 'drizzle-orm';
import type { RequestHandler } from 'express';
import type { Database } from '../db/client.js';
import { permissions, rolePermissions } from '../db/schema/index.js';
import { AppError } from '../lib/errors.js';
import { authOf } from './authenticate.js';

export async function loadMatrix(db: Pick<Database, 'select'>, roleId: string): Promise<PermissionMatrix> {
  const rows = await db
    .select({ module: permissions.module, action: permissions.action })
    .from(rolePermissions)
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(eq(rolePermissions.roleId, roleId));
  const asked: Record<string, Record<string, boolean>> = {};
  for (const { module, action } of rows) (asked[module] ??= {})[action] = true;
  return normalizeMatrix(asked);
}

// ponytail: cache en mémoire, valable pour une seule instance d'API (ADR-010) ; au-delà, expiration courte ou bus.
export function createPermissionCache(db: Database) {
  const cache = new Map<string, Promise<PermissionMatrix>>();
  return {
    forRole(roleId: string): Promise<PermissionMatrix> {
      let matrix = cache.get(roleId);
      if (!matrix) {
        matrix = loadMatrix(db, roleId);
        cache.set(roleId, matrix);
        matrix.catch(() => cache.delete(roleId));
      }
      return matrix;
    },
    invalidate(roleId?: string): void {
      if (roleId) cache.delete(roleId);
      else cache.clear();
    },
  };
}
export type PermissionCache = ReturnType<typeof createPermissionCache>;

export const authorizeAny =
  (cache: PermissionCache, modules: readonly ModuleId[], action: ActionId): RequestHandler =>
  async (_req, res, next) => {
    const matrix = await cache.forRole(authOf(res).roleId);
    if (!modules.some((module) => canDo(matrix, module, action))) {
      throw new AppError('FORBIDDEN', { details: { required: `${modules.join('|')}:${action}` } });
    }
    next();
  };

export const authorize =
  (cache: PermissionCache, module: ModuleId, action: ActionId): RequestHandler =>
  async (_req, res, next) => {
    const matrix = await cache.forRole(authOf(res).roleId);
    if (!canDo(matrix, module, action)) throw new AppError('FORBIDDEN', { details: { required: `${module}:${action}` } });
    next();
  };
