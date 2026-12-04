import { eq } from 'drizzle-orm';
import type { Logger } from 'pino';
import { userTokens, users } from '../../db/schema/index.js';
import type { Auth } from '../../http/routes.js';
import { AppError } from '../../lib/errors.js';
import type { Mailer } from '../../lib/mailer.js';
import { adminLink, emailLocale, renderEmail, type EmailKind } from './emails.js';
import { verifyPassword } from './passwords.js';
import { findProfile, findUserByEmail, logConnection, revokeSessions } from './repository.js';
import type { AuthDependencies, Client } from './service.js';
import { setPassword } from './set-password.js';
import { findUsableToken, invalidToken, issueUserToken, type Purpose } from './user-tokens.js';

export type PasswordDependencies = AuthDependencies & { mailer: Mailer; logger: Logger };
type User = typeof users.$inferSelect;

export function createPasswordService({ config, db, clock, ids, mailer, logger }: PasswordDependencies) {
  const send = (user: User, kind: EmailKind, values: Record<string, string | number> = {}) =>
    mailer.send({ to: user.email, ...renderEmail(kind, emailLocale(config, user.uiLocale), { name: user.name, ...values }) });
  const inBackground = (work: Promise<unknown>) =>
    void work.catch((error: unknown) => logger.error({ err: error }, 'courriel non envoyé'));

  const record = (
    writer: Parameters<typeof logConnection>[0],
    event: 'password_reset' | 'password_changed',
    user: User,
    client: Client,
  ) =>
    logConnection(writer, { id: ids(), ts: clock(), event, email: user.email, userId: user.id, ip: client.ip, userAgent: client.userAgent });

  /** Réinitialisation et invitation : jeton consommé seulement si le mot de passe est accepté. */
  async function redeem(token: string, password: string, purpose: Purpose, client: Client): Promise<User> {
    return db.transaction(async (tx) => {
      const now = clock();
      const found = await findUsableToken(tx, token, purpose, now);
      const [user] = await tx.select().from(users).where(eq(users.id, found.userId)).for('update');
      if (!user || user.status !== 'active' || user.deletedAt) throw invalidToken();
      if (purpose === 'invite' && user.passwordHash) throw invalidToken();
      await setPassword(tx, config, ids, user, password, now);
      await tx.update(userTokens).set({ usedAt: now }).where(eq(userTokens.id, found.id));
      await revokeSessions(tx, { userId: user.id }, 'password_changed', now);
      await record(tx, purpose === 'reset' ? 'password_reset' : 'password_changed', user, client);
      return user;
    });
  }

  return {
    /** Répond avant de travailler : le temps de réponse ne révèle pas si le compte existe. */
    forgot(email: string): void {
      inBackground(
        (async () => {
          const user = await findUserByEmail(db, email);
          if (!user?.passwordHash || user.status !== 'active') return;
          const token = await issueUserToken(db, config, ids, { userId: user.id, purpose: 'reset', now: clock() });
          await send(user, 'reset', { link: adminLink(config, 'reset', token), minutes: config.auth.resetTtlMinutes });
        })(),
      );
    },

    async reset(token: string, password: string, client: Client): Promise<void> {
      const user = await redeem(token, password, 'reset', client);
      inBackground(send(user, 'passwordChanged'));
    },

    async acceptInvitation(token: string, password: string, client: Client): Promise<void> {
      await redeem(token, password, 'invite', client);
    },

    /** Les autres sessions tombent, la courante reste. */
    async change(auth: Auth, input: { currentPassword: string; newPassword: string }, client: Client): Promise<void> {
      const profile = await findProfile(db, auth.userId);
      if (!profile?.user.passwordHash || !(await verifyPassword(profile.user.passwordHash, input.currentPassword))) {
        throw new AppError('VALIDATION_ERROR', {
          errors: [{ field: 'currentPassword', code: 'invalid', message: 'Current password is wrong.' }],
        });
      }
      const user = profile.user;
      await db.transaction(async (tx) => {
        const now = clock();
        await setPassword(tx, config, ids, user, input.newPassword, now);
        await revokeSessions(tx, { userId: user.id, except: auth.sessionId }, 'password_changed', now);
        await record(tx, 'password_changed', user, client);
      });
      inBackground(send(user, 'passwordChanged'));
    },
  };
}
export type PasswordService = ReturnType<typeof createPasswordService>;
