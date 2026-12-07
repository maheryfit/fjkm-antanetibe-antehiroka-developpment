import { and, eq, isNull } from 'drizzle-orm';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { userTokens } from '../../db/schema/index.js';
import { AppError } from '../../lib/errors.js';
import { newOpaqueToken, sha256 } from './tokens.js';

export type Purpose = 'invite' | 'reset';

export const invalidToken = () =>
  new AppError('VALIDATION_ERROR', { errors: [{ field: 'token', code: 'invalid', message: 'Invalid or expired link.' }] });

/** Jeton à usage unique, stocké haché ; en émettre un annule les précédents du même usage. */
export async function issueUserToken(
  db: Pick<Database, 'insert' | 'update'>,
  config: Config,
  ids: () => string,
  { userId, purpose, now }: { userId: string; purpose: Purpose; now: Date },
): Promise<string> {
  const token = newOpaqueToken();
  const lifetime = purpose === 'invite' ? config.auth.inviteTtlHours * 3_600_000 : config.auth.resetTtlMinutes * 60_000;
  await db
    .update(userTokens)
    .set({ usedAt: now })
    .where(and(eq(userTokens.userId, userId), eq(userTokens.purpose, purpose), isNull(userTokens.usedAt)));
  await db
    .insert(userTokens)
    .values({ id: ids(), userId, purpose, tokenHash: sha256(token), createdAt: now, expiresAt: new Date(now.getTime() + lifetime) });
  return token;
}

export async function findUsableToken(db: Pick<Database, 'select'>, token: string, purpose: Purpose, now: Date) {
  const [row] = await db.select().from(userTokens).where(eq(userTokens.tokenHash, sha256(token))).for('update');
  if (!row || row.purpose !== purpose || row.usedAt || row.expiresAt <= now) throw invalidToken();
  return row;
}
