import { desc, eq } from 'drizzle-orm';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { passwordHistory, users } from '../../db/schema/index.js';
import { AppError } from '../../lib/errors.js';
import { checkPassword } from '../../lib/password-policy.js';
import { hashPassword, verifyPassword } from './passwords.js';

type User = typeof users.$inferSelect;
type Writer = Pick<Database, 'select' | 'insert' | 'update'>;

const refuse = (code: string, message: string) =>
  new AppError('VALIDATION_ERROR', { errors: [{ field: 'password', code, message }] });

/** Applique la politique et l'historique, puis pose le nouveau mot de passe. À appeler dans une transaction. */
export async function setPassword(
  db: Writer,
  config: Config,
  ids: () => string,
  user: User,
  password: string,
  now: Date,
): Promise<void> {
  const problem = checkPassword(password, user, config.auth.passwordMinLength);
  if (problem) throw new AppError('VALIDATION_ERROR', { errors: [problem] });
  const previous = await db
    .select({ hash: passwordHistory.passwordHash })
    .from(passwordHistory)
    .where(eq(passwordHistory.userId, user.id))
    .orderBy(desc(passwordHistory.createdAt), desc(passwordHistory.id))
    .limit(Math.max(config.auth.passwordHistory - 1, 0));
  const recent = [user.passwordHash, ...previous.map((row) => row.hash)].filter((hash): hash is string => Boolean(hash));
  for (const hash of recent) {
    if (await verifyPassword(hash, password)) throw refuse('reused', 'Password was used recently.');
  }
  if (user.passwordHash) {
    await db.insert(passwordHistory).values({ id: ids(), userId: user.id, passwordHash: user.passwordHash, createdAt: now });
  }
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(config, password), passwordChangedAt: now, failedLoginCount: 0, lockedUntil: null })
    .where(eq(users.id, user.id));
}
