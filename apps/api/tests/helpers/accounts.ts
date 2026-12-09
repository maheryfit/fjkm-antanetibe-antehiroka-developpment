import { eq } from 'drizzle-orm';
import type { Config } from '../../src/config/env.js';
import { roles, sessions, users } from '../../src/db/schema/index.js';
import { insertedId } from '../../src/db/client.js';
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
  const userId = insertedId(await t.db.insert(users).values({
    name: 'Rasoa',
    email: `${newId().toLowerCase()}@example.test`,
    roleId: found.id,
    ...user,
  }));
  const expires = new Date(now.getTime() + DAY);
  const sessionId = insertedId(await t.db.insert(sessions).values({
    userId,
    familyId: '0',
    refreshTokenHash: sha256(newOpaqueToken()),
    idleExpiresAt: expires,
    absoluteExpiresAt: expires,
  }));
  await t.db.update(sessions).set({ familyId: sessionId }).where(eq(sessions.id, sessionId));
  const token = await signAccess(config, { userId, sessionId }, now);
  return {
    userId,
    sessionId,
    roleId: found.id,
    cookie: `${config.auth.cookie.accessName}=${token}`,
    csrf: csrfFor(config, sessionId),
  };
}
