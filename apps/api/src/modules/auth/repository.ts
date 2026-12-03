import { and, desc, eq, isNull, ne, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { connectionLogs, roles, sessions, users } from '../../db/schema/index.js';

type Reader = Pick<Database, 'select'>;

export async function findSession(db: Reader, sessionId: string) {
  const [row] = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.id, sessionId));
  return row;
}

/** `active_email` est nul pour un compte supprimé. */
export async function findUserByEmail(db: Reader, email: string) {
  const [user] = await db.select().from(users).where(eq(users.activeEmail, email));
  return user;
}

export async function findProfile(db: Reader, userId: string) {
  const [row] = await db
    .select({ user: users, role: roles })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(eq(users.id, userId));
  return row;
}

type Reason = NonNullable<(typeof sessions.$inferSelect)['revokedReason']>;

export async function revokeSessions(
  db: Pick<Database, 'update'>,
  target: { userId?: string; familyId?: string; sessionId?: string; except?: string },
  reason: Reason,
  now: Date,
): Promise<void> {
  const filters: SQL[] = [isNull(sessions.revokedAt)];
  if (target.userId) filters.push(eq(sessions.userId, target.userId));
  if (target.familyId) filters.push(eq(sessions.familyId, target.familyId));
  if (target.sessionId) filters.push(eq(sessions.id, target.sessionId));
  // Sans cible, la requête révoquerait tout le monde : c'est réservé à la commande d'urgence.
  if (filters.length === 1) throw new Error('révocation sans cible');
  if (target.except) filters.push(ne(sessions.id, target.except));
  await db.update(sessions).set({ revokedAt: now, revokedReason: reason }).where(and(...filters));
}

export async function logConnection(db: Pick<Database, 'insert'>, entry: typeof connectionLogs.$inferInsert): Promise<void> {
  await db.insert(connectionLogs).values(entry);
}

/** Dernier échec compté : un essai refusé (verrou, compte désactivé) porte une raison et ne prolonge rien. */
export async function lastFailureAt(db: Reader, email: string): Promise<Date | undefined> {
  const [row] = await db
    .select({ ts: connectionLogs.ts })
    .from(connectionLogs)
    .where(and(eq(connectionLogs.email, email), eq(connectionLogs.event, 'failed'), isNull(connectionLogs.reason)))
    .orderBy(desc(connectionLogs.ts))
    .limit(1);
  return row?.ts;
}
