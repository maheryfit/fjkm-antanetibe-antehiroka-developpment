import { emailSchema } from '@fjkm/contracts';
import { eq, isNull } from 'drizzle-orm';
import type { Config } from '../config/env.js';
import type { Database } from '../db/client.js';
import { roles, sessions, users } from '../db/schema/index.js';
import { writeAudit } from '../lib/audit.js';
import type { Clock } from '../lib/clock.js';
import { checkPassword } from '../lib/password-policy.js';
import { hashPassword } from '../modules/auth/passwords.js';
import { findUserByEmail } from '../modules/auth/repository.js';

export interface CommandDependencies {
  config: Config;
  db: Database;
  ids: () => string;
  clock: Clock;
}

export async function createAdmin(
  { config, db, ids, clock }: CommandDependencies,
  input: { email: string; name: string; password: string },
): Promise<void> {
  const email = emailSchema.parse(input.email);
  const name = input.name.trim();
  if (!name || name.length > 80) throw new Error('Nom requis (80 caractères au plus).');
  const problem = checkPassword(input.password, { email, name }, config.auth.passwordMinLength);
  if (problem) throw new Error(problem.message);
  if (await findUserByEmail(db, email)) throw new Error(`Le compte ${email} existe déjà.`);
  const [role] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, 'admin'));
  if (!role) throw new Error('Rôle admin absent : lancer d’abord db:seed.');
  const passwordHash = await hashPassword(config, input.password);
  const id = ids();
  await db.transaction(async (tx) => {
    await tx.insert(users).values({ id, name, email, roleId: role.id, passwordHash, passwordChangedAt: clock() });
    await writeAudit(tx, { userId: null, action: 'create', entity: 'users', entityId: id }, ids(), clock());
  });
}

export async function unlockUser({ db, ids, clock }: CommandDependencies, email: string): Promise<void> {
  const user = await findUserByEmail(db, emailSchema.parse(email));
  if (!user) throw new Error('Compte introuvable.');
  await db.transaction(async (tx) => {
    await tx.update(users).set({ failedLoginCount: 0, lockedUntil: null }).where(eq(users.id, user.id));
    await writeAudit(tx, { userId: null, action: 'unlock', entity: 'users', entityId: user.id }, ids(), clock());
  });
}

/** Urgence (AUTH §15) : déconnecte tout le monde. Renvoie le nombre de sessions coupées. */
export async function revokeAllSessions({ db, ids, clock }: CommandDependencies): Promise<number> {
  const [result] = await db
    .update(sessions)
    .set({ revokedAt: clock(), revokedReason: 'admin_revoked' })
    .where(isNull(sessions.revokedAt));
  await writeAudit(db, { userId: null, action: 'revoke_all', entity: 'sessions', entityId: null }, ids(), clock());
  return result.affectedRows;
}
