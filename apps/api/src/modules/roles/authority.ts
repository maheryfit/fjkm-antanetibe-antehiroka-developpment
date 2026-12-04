import { exceeds, type PermissionMatrix } from '@fjkm/contracts';
import type { Database } from '../../db/client.js';
import type { Auth } from '../../http/routes.js';
import { AppError } from '../../lib/errors.js';
import { loadMatrix } from '../../middleware/authorize.js';
import { findRole } from './repository.js';

export const ADMIN_ROLE = 'admin';

export interface Actor {
  isAdmin: boolean;
  matrix: PermissionMatrix;
}

/** Droits relus dans la transaction : le cache ne décide pas d'une écriture sur les droits. */
export async function actorOf(db: Pick<Database, 'select'>, auth: Auth): Promise<Actor> {
  const role = await findRole(db, auth.roleId);
  return { isAdmin: role?.key === ADMIN_ROLE, matrix: await loadMatrix(db, auth.roleId) };
}

/** Un non-administrateur n'agit que sur des rôles dont les droits ne dépassent pas les siens. */
export async function assertMayHandle(db: Pick<Database, 'select'>, actor: Actor, role: { id: string; key: string }): Promise<void> {
  if (actor.isAdmin) return;
  if (role.key === ADMIN_ROLE || exceeds(await loadMatrix(db, role.id), actor.matrix)) throw new AppError('FORBIDDEN');
}
