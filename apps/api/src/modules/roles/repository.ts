import { asc, count, eq, isNull } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { permissions, rolePermissions, roles, users } from '../../db/schema/index.js';

type Reader = Pick<Database, 'select'>;

export async function findRole(db: Reader, id: string) {
  const [role] = await db.select().from(roles).where(eq(roles.id, id));
  return role;
}

export async function lockRole(db: Reader, id: string) {
  const [role] = await db.select().from(roles).where(eq(roles.id, id)).for('update');
  return role;
}

export const allRoles = (db: Reader) => db.select().from(roles).orderBy(asc(roles.name));

/** Comptes non supprimés par rôle. */
export async function userCounts(db: Reader): Promise<Map<string, number>> {
  const rows = await db.select({ roleId: users.roleId, total: count() }).from(users).where(isNull(users.deletedAt)).groupBy(users.roleId);
  return new Map(rows.map((row) => [row.roleId, row.total]));
}

/** Compte aussi les comptes supprimés : ils gardent leur rôle et peuvent être restaurés. */
export async function isRoleUsed(db: Reader, roleId: string): Promise<boolean> {
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.roleId, roleId)).limit(1);
  return user !== undefined;
}

export async function permissionIds(db: Reader, wanted: (module: string, action: string) => boolean): Promise<string[]> {
  const catalog = await db.select().from(permissions);
  return catalog.filter((row) => wanted(row.module, row.action)).map((row) => row.id);
}

export async function replacePermissions(db: Pick<Database, 'insert' | 'delete'>, roleId: string, ids: string[]): Promise<void> {
  await db.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));
  if (ids.length > 0) await db.insert(rolePermissions).values(ids.map((permissionId) => ({ roleId, permissionId })));
}
