import { insertedId } from '../db/client.js';
import { emailSchema } from '@fjkm/contracts';
import { isUiLocale } from '@fjkm/i18n';
import { eq, isNull } from 'drizzle-orm';
import type { Config } from '../config/env.js';
import type { Database } from '../db/client.js';
import { languages, roles, sessions, users } from '../db/schema/index.js';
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

/** Vrai dès qu'un compte existe : le déploiement ne crée le premier administrateur que sur une base sans compte. */
export async function hasAnyUser(db: Database): Promise<boolean> {
  const [row] = await db.select({ id: users.id }).from(users).limit(1);
  return Boolean(row);
}

export async function createAdmin(
  { config, db, clock }: CommandDependencies,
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
  await db.transaction(async (tx) => {
    const id = insertedId(await tx.insert(users).values({ name, email, roleId: role.id, passwordHash, passwordChangedAt: clock() }));
    await writeAudit(tx, { userId: null, action: 'create', entity: 'users', entityId: id }, clock());
  });
}

export async function unlockUser({ db, clock }: CommandDependencies, email: string): Promise<void> {
  const user = await findUserByEmail(db, emailSchema.parse(email));
  if (!user) throw new Error('Compte introuvable.');
  await db.transaction(async (tx) => {
    await tx.update(users).set({ failedLoginCount: 0, lockedUntil: null }).where(eq(users.id, user.id));
    await writeAudit(tx, { userId: null, action: 'unlock', entity: 'users', entityId: user.id }, clock());
  });
}

/** Urgence (AUTH §15) : déconnecte tout le monde. Renvoie le nombre de sessions coupées. */
export async function revokeAllSessions({ db, clock }: CommandDependencies): Promise<number> {
  const [result] = await db
    .update(sessions)
    .set({ revokedAt: clock(), revokedReason: 'admin_revoked' })
    .where(isNull(sessions.revokedAt));
  await writeAudit(db, { userId: null, action: 'revoke_all', entity: 'sessions', entityId: null }, clock());
  return result.affectedRows;
}

/** Rend une langue publique (AGENTS §7 : décision humaine). Refusée sans messages d'interface : la landing ne saurait pas l'afficher. */
export async function publishLanguage({ db, clock }: CommandDependencies, code: string): Promise<void> {
  const [language] = await db.select().from(languages).where(eq(languages.code, code));
  if (!language) throw new Error(`Langue inconnue : ${code}.`);
  if (!isUiLocale(code)) throw new Error(`La langue ${code} n’a pas de messages d’interface : ajouter packages/i18n/messages/${code} d’abord.`);
  if (language.publicEnabled) return;
  await db.transaction(async (tx) => {
    await tx.update(languages).set({ publicEnabled: true }).where(eq(languages.code, code));
    await writeAudit(tx, { userId: null, action: 'language_public', entity: 'languages', entityId: null, changes: { code: [null, code], publicEnabled: [false, true] } }, clock());
  });
}
