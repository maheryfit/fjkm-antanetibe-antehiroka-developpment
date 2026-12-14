import type { UiLocale, UserDto } from '@fjkm/contracts';
import { and, asc, count, eq, isNotNull, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { roles, users, userTokens } from '../../db/schema/index.js';
import { contains, sortBy, withinDays } from '../../lib/list-query.js';
import { ADMIN_ROLE } from '../roles/authority.js';

type Reader = Pick<Database, 'select'>;

const selection = (db: Reader) =>
  db.select({ user: users, role: roles }).from(users).innerJoin(roles, eq(roles.id, users.roleId));

export type UserRecord = Awaited<ReturnType<typeof selection>>[number];

export const toDto = ({ user, role }: UserRecord): UserDto => ({
  id: user.id,
  name: user.name,
  email: user.email,
  status: user.status,
  role: { id: role.id, key: role.key, name: role.name },
  uiLocale: user.uiLocale as UiLocale | null,
  invitationPending: user.passwordHash === null,
  lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
  version: user.version,
  createdAt: user.createdAt.toISOString(),
  updatedAt: user.updatedAt.toISOString(),
});

export async function findRecord(db: Reader, id: string, deleted = false): Promise<UserRecord | undefined> {
  const [row] = await selection(db).where(and(eq(users.id, id), deleted ? isNotNull(users.deletedAt) : isNull(users.deletedAt)));
  return row;
}

export async function lockUser(db: Reader, id: string): Promise<void> {
  await db.select({ id: users.id }).from(users).where(eq(users.id, id)).for('update');
}

/**
 * Administrateurs capables d'agir (actifs, non supprimés, mot de passe choisi), verrouillés.
 * Le verrou sur le rôle fait passer les changements d'administrateurs un par un.
 */
export async function lockAdmins(db: Reader): Promise<string[]> {
  const [role] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, ADMIN_ROLE)).for('update');
  if (!role) return [];
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.roleId, role.id), eq(users.status, 'active'), isNull(users.deletedAt), isNotNull(users.passwordHash)))
    .for('update');
  return rows.map((row) => row.id);
}

export interface UserListQuery {
  page: number;
  pageSize: number;
  q?: string | undefined;
  'filter[role]'?: string | undefined;
  'filter[name]'?: string | undefined;
  'filter[email]'?: string | undefined;
  from?: string | undefined;
  to?: string | undefined;
  status?: 'active' | 'disabled' | undefined;
  sort?: string | undefined;
}

const SORTABLE = { name: users.name, email: users.email, status: users.status, lastLoginAt: users.lastLoginAt, createdAt: users.createdAt };

export async function listRecords(db: Reader, query: UserListQuery, timeZone: string) {
  const filters: (SQL | undefined)[] = [
    isNull(users.deletedAt),
    contains(users.name, query['filter[name]']),
    contains(users.email, query['filter[email]']),
    withinDays(users.lastLoginAt, query, timeZone),
  ];
  // LOCATE suit la collation (casse et accents ignorés) et ne connaît pas de caractère joker.
  if (query.q) filters.push(or(sql`locate(${query.q}, ${users.name}) > 0`, sql`locate(${query.q}, ${users.email}) > 0`));
  if (query['filter[role]']) filters.push(eq(users.roleId, query['filter[role]']));
  if (query.status) filters.push(eq(users.status, query.status));
  const where = and(...filters);
  const order = sortBy(query.sort, SORTABLE, 'name');
  const rows = await selection(db)
    .where(where)
    .orderBy(...order, asc(users.id))
    .limit(query.pageSize)
    .offset((query.page - 1) * query.pageSize);
  const [found] = await db.select({ total: count() }).from(users).where(where);
  return { rows, total: found?.total ?? 0 };
}

/** Les liens d'invitation et de réinitialisation déjà envoyés ne valent plus. */
export async function cancelTokens(db: Pick<Database, 'update'>, userId: string, now: Date): Promise<void> {
  await db.update(userTokens).set({ usedAt: now }).where(and(eq(userTokens.userId, userId), isNull(userTokens.usedAt)));
}
