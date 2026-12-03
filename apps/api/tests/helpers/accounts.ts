import { eq } from 'drizzle-orm';
import type { Config } from '../../src/config/env.js';
import { roles, sessions, users } from '../../src/db/schema/index.js';
import { newId } from '../../src/lib/ids.js';
import { csrfFor, newOpaqueToken, sha256, signAccess } from '../../src/modules/auth/tokens.js';
import type { TestDb } from './mysql.js';

interface Options {
  role?: 'admin' | 'editor' | 'translator' | 'viewer';
  user?: Partial<typeof users.$inferInsert>;
}

const DAY = 86_400_000;

/** Compte et session posés directement en base (le référentiel doit être chargé). */
export async function signedIn(t: TestDb, config: Config, now: Date, { role = 'viewer', user = {} }: Options = {}) {
  const [found] = await t.db.select({ id: roles.id }).from(roles).where(eq(roles.key, role));
  if (!found) throw new Error(`rôle absent : ${role}`);
  const userId = newId();
  await t.db.insert(users).values({
    id: userId,
    name: 'Rasoa',
    email: `${userId.toLowerCase()}@example.test`,
    roleId: found.id,
    ...user,
  });
  const sessionId = newId();
  const expires = new Date(now.getTime() + DAY);
  await t.db.insert(sessions).values({
    id: sessionId,
    userId,
    familyId: sessionId,
    refreshTokenHash: sha256(newOpaqueToken()),
    idleExpiresAt: expires,
    absoluteExpiresAt: expires,
  });
  const token = await signAccess(config, { userId, sessionId }, now);
  return {
    userId,
    sessionId,
    roleId: found.id,
    cookie: `${config.auth.cookie.accessName}=${token}`,
    csrf: csrfFor(config, sessionId),
  };
}
