import { insertedId } from '../../db/client.js';
import { UI_LOCALES, type Me, type SessionDto, type UiLocale } from '@fjkm/contracts';
import { and, desc, eq, gt, isNull, or } from 'drizzle-orm';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { sessions, users } from '../../db/schema/index.js';
import type { Auth } from '../../http/routes.js';
import type { Clock } from '../../lib/clock.js';
import { AppError } from '../../lib/errors.js';
import { createKeyedQueue } from '../../lib/keyed-queue.js';
import type { PermissionCache } from '../../middleware/authorize.js';
import { createGhostLock, isStale, lockSeconds, secondsUntil } from './lockout.js';
import { hashPassword, needsRehash, verifyDummy, verifyPassword } from './passwords.js';
import {
  findProfile,
  findSession,
  findUserByEmail,
  lastFailureAt,
  logConnection,
  revokeSessions,
} from './repository.js';
import { csrfFor, newOpaqueToken, sha256, signAccess, verifyAccess } from './tokens.js';

export interface AuthDependencies {
  config: Config;
  db: Database;
  clock: Clock;
  ids: () => string;
  permissions: PermissionCache;
}

export interface Client {
  ip: string;
  userAgent: string | null;
}

export interface Opened {
  me: Me;
  /** Sans `refresh` : le cookie de rafraîchissement ne change pas. */
  tokens: { access: string; refresh?: string; remember: boolean };
}

type User = typeof users.$inferSelect;
type Event = 'login' | 'failed' | 'logout' | 'locked' | 'refresh_reuse';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function createAuthService({ config, db, clock, permissions }: AuthDependencies) {
  const ghosts = createGhostLock(config.auth.lock);
  // Un seul essai à la fois par e-mail : des essais simultanés ne passent pas sous le verrou.
  // ponytail: file en mémoire, valable pour une seule instance (ADR-010) ; verrou partagé au-delà.
  const oneAtATime = createKeyedQueue();
  const locked = (seconds: number) => new AppError('AUTH_ACCOUNT_LOCKED', { retryAfterSeconds: seconds });

  const record = (
    writer: Pick<Database, 'insert'>,
    event: Event,
    who: { email: string; userId?: string },
    client: Client,
    reason?: 'locked' | 'account_disabled',
  ) =>
    logConnection(writer, {
      ts: clock(),
      event,
      email: who.email,
      userId: who.userId ?? null,
      ip: client.ip,
      userAgent: client.userAgent,
      reason: reason ?? null,
    });

  const idleUntil = (remember: boolean, now: Date, absolute: Date) => {
    const idle = remember ? config.auth.idleDaysRemember * DAY : config.auth.idleMinutes * MINUTE;
    return new Date(Math.min(now.getTime() + idle, absolute.getTime()));
  };

  async function me(auth: Pick<Auth, 'userId' | 'sessionId'>): Promise<Me> {
    const [profile, found] = await Promise.all([findProfile(db, auth.userId), findSession(db, auth.sessionId)]);
    if (!profile || !found) throw new AppError('AUTH_SESSION_REVOKED');
    const { user, role } = profile;
    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        uiLocale: user.uiLocale as UiLocale | null,
        role: { id: role.id, key: role.key, name: role.name },
      },
      permissions: await permissions.forRole(role.id),
      csrfToken: csrfFor(config, auth.sessionId),
      session: {
        id: found.session.id,
        expiresAt: found.session.idleExpiresAt.toISOString(),
        absoluteExpiresAt: found.session.absoluteExpiresAt.toISOString(),
      },
    };
  }

  async function open(
    userId: string,
    sessionId: string,
    refresh: string | undefined,
    remember: boolean,
  ): Promise<Opened> {
    const access = await signAccess(config, { userId, sessionId }, clock());
    return { me: await me({ userId, sessionId }), tokens: { access, remember, ...(refresh && { refresh }) } };
  }

  async function fail(user: User, client: Client): Promise<void> {
    await db.transaction(async (tx) => {
      const now = clock();
      const [row] = await tx.select().from(users).where(eq(users.id, user.id)).for('update');
      if (!row) return;
      const stale = isStale(await lastFailureAt(tx, row.email), now, config.auth.lock);
      const failures = stale ? 1 : row.failedLoginCount + 1;
      const seconds = lockSeconds(failures, config.auth.lock);
      await tx
        .update(users)
        .set({ failedLoginCount: failures, ...(seconds && { lockedUntil: new Date(now.getTime() + seconds * 1000) }) })
        .where(eq(users.id, row.id));
      const who = { email: row.email, userId: row.id };
      await record(tx, 'failed', who, client);
      if (seconds) await record(tx, 'locked', who, client);
    });
  }

  async function refuseWhileLocked(user: User, client: Client): Promise<void> {
    const waiting = secondsUntil(user.lockedUntil, clock());
    if (!waiting) return;
    await record(db, 'failed', { email: user.email, userId: user.id }, client, 'locked');
    throw locked(waiting);
  }

  async function attempt(
    input: { email: string; password: string; remember: boolean },
    client: Client,
  ): Promise<Opened> {
    const now = clock();
    const user = await findUserByEmail(db, input.email);
    // Compte invité sans mot de passe : traité comme inconnu.
    if (!user?.passwordHash) {
      const who = { email: input.email };
      const waiting = ghosts.remaining(input.email, now);
      if (waiting) {
        await record(db, 'failed', who, client, 'locked');
        throw locked(waiting);
      }
      await verifyDummy(config, input.password);
      const seconds = ghosts.fail(input.email, now);
      await record(db, 'failed', who, client);
      if (seconds) await record(db, 'locked', who, client);
      throw new AppError('AUTH_INVALID_CREDENTIALS');
    }

    const who = { email: user.email, userId: user.id };
    await refuseWhileLocked(user, client);
    if (!(await verifyPassword(user.passwordHash, input.password))) {
      await fail(user, client);
      throw new AppError('AUTH_INVALID_CREDENTIALS');
    }
    if (user.status !== 'active') {
      await record(db, 'failed', who, client, 'account_disabled');
      throw new AppError('AUTH_ACCOUNT_DISABLED');
    }

    let sessionId = '';
    const refresh = newOpaqueToken();
    const absolute = new Date(
      now.getTime() + (input.remember ? config.auth.rememberDays * DAY : config.auth.absoluteHours * HOUR),
    );
    const rehashed = needsRehash(config, user.passwordHash) ? await hashPassword(config, input.password) : undefined;
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ failedLoginCount: 0, lockedUntil: null, lastLoginAt: now, ...(rehashed && { passwordHash: rehashed }) })
        .where(eq(users.id, user.id));
      // Toujours une session neuve : aucune fixation possible.
      const inserted = await tx.insert(sessions).values({
        userId: user.id,
        // La famille porte le numéro de sa première session, connu seulement après l'insertion.
        familyId: '0',
        refreshTokenHash: sha256(refresh),
        remember: input.remember,
        userAgent: client.userAgent,
        ip: client.ip,
        createdAt: now,
        lastUsedAt: now,
        idleExpiresAt: idleUntil(input.remember, now, absolute),
        absoluteExpiresAt: absolute,
      });
      sessionId = insertedId(inserted);
      await tx.update(sessions).set({ familyId: sessionId }).where(eq(sessions.id, sessionId));
      await record(tx, 'login', who, client);
    });
    return open(user.id, sessionId, refresh, input.remember);
  }

  return {
    me,

    login: (input: { email: string; password: string; remember: boolean }, client: Client): Promise<Opened> =>
      oneAtATime(input.email, () => attempt(input, client)),

    /**
     * Mot de passe actuel d'une session ouverte : même file et même verrou que la connexion,
     * sinon un cookie volé permettrait de le deviner sans limite. Rien en retour s'il est faux.
     */
    async confirmPassword(userId: string, password: string, client: Client): Promise<User | undefined> {
      const profile = await findProfile(db, userId);
      if (!profile) return undefined;
      const { email } = profile.user;
      return oneAtATime(email, async () => {
        // Relu dans la file : l'essai précédent a pu poser le verrou.
        const user = await findUserByEmail(db, email);
        if (!user?.passwordHash) return undefined;
        await refuseWhileLocked(user, client);
        if (!(await verifyPassword(user.passwordHash, password))) {
          await fail(user, client);
          return undefined;
        }
        await db.update(users).set({ failedLoginCount: 0, lockedUntil: null }).where(eq(users.id, user.id));
        return user;
      });
    },

    async refresh(token: string | undefined, client: Client): Promise<Opened> {
      if (!token) throw new AppError('AUTH_REQUIRED');
      const hash = sha256(token);
      const next = newOpaqueToken();
      // read committed : la recherche sur previous_token_hash (non indexé) ne verrouille que la ligne trouvée.
      const outcome = await db.transaction(
        async (tx) => {
          const now = clock();
          let [row] = await tx.select().from(sessions).where(eq(sessions.refreshTokenHash, hash)).for('update');
          const current = row !== undefined;
          if (!row) [row] = await tx.select().from(sessions).where(eq(sessions.previousTokenHash, hash)).for('update');
          if (!row) return { error: 'AUTH_REQUIRED' as const };
          if (row.revokedAt) {
            const reused = row.revokedReason === 'rotated_reuse';
            return { error: reused ? ('AUTH_REFRESH_REUSED' as const) : ('AUTH_SESSION_REVOKED' as const) };
          }
          const [user] = await tx.select().from(users).where(eq(users.id, row.userId));
          const expired = row.idleExpiresAt <= now || row.absoluteExpiresAt <= now;
          if (!user || user.status !== 'active' || user.deletedAt || expired) {
            await revokeSessions(tx, { sessionId: row.id }, expired ? 'expired' : 'user_disabled', now);
            return { error: 'AUTH_SESSION_REVOKED' as const };
          }
          if (current) {
            await tx
              .update(sessions)
              .set({
                refreshTokenHash: sha256(next),
                previousTokenHash: hash,
                lastUsedAt: now,
                idleExpiresAt: idleUntil(row.remember, now, row.absoluteExpiresAt),
              })
              .where(eq(sessions.id, row.id));
          } else if (now.getTime() - row.lastUsedAt.getTime() > config.auth.reuseGraceSeconds * 1000) {
            // Jeton déjà tourné présenté trop tard : on suppose un vol, toute la famille tombe.
            await revokeSessions(tx, { familyId: row.familyId }, 'rotated_reuse', now);
            await record(tx, 'refresh_reuse', { email: user.email, userId: user.id }, client);
            return { error: 'AUTH_REFRESH_REUSED' as const };
          }
          return { userId: user.id, sessionId: row.id, remember: row.remember, rotated: current };
        },
        { isolationLevel: 'read committed' },
      );
      if ('error' in outcome) throw new AppError(outcome.error);
      return open(outcome.userId, outcome.sessionId, outcome.rotated ? next : undefined, outcome.remember);
    },

    /** Ne lève jamais pour un jeton absent ou invalide : se déconnecter doit toujours aboutir. */
    async logout(tokens: { refresh?: string; access?: string }, client: Client): Promise<void> {
      const now = clock();
      let sessionId: string | undefined;
      if (tokens.refresh) {
        const hash = sha256(tokens.refresh);
        const [row] = await db
          .select({ id: sessions.id })
          .from(sessions)
          .where(or(eq(sessions.refreshTokenHash, hash), eq(sessions.previousTokenHash, hash)));
        sessionId = row?.id;
      }
      if (!sessionId && tokens.access) {
        sessionId = await verifyAccess(config, tokens.access, now, { ignoreExpiry: true }).then(
          (ids) => ids.sessionId,
          () => undefined,
        );
      }
      const found = sessionId ? await findSession(db, sessionId) : undefined;
      if (!found || found.session.revokedAt) return;
      await revokeSessions(db, { sessionId: found.session.id }, 'logout', now);
      await record(db, 'logout', { email: found.user.email, userId: found.user.id }, client);
    },

    async logoutAll(auth: Auth, client: Client): Promise<void> {
      const profile = await findProfile(db, auth.userId);
      await revokeSessions(db, { userId: auth.userId }, 'logout_all', clock());
      if (profile) await record(db, 'logout', { email: profile.user.email, userId: auth.userId }, client);
    },

    async sessions(auth: Auth): Promise<SessionDto[]> {
      const now = clock();
      const rows = await db
        .select()
        .from(sessions)
        .where(
          and(
            eq(sessions.userId, auth.userId),
            isNull(sessions.revokedAt),
            gt(sessions.idleExpiresAt, now),
            gt(sessions.absoluteExpiresAt, now),
          ),
        )
        .orderBy(desc(sessions.createdAt));
      return rows.map((row) => ({
        id: row.id,
        userAgent: row.userAgent,
        ip: row.ip,
        createdAt: row.createdAt.toISOString(),
        lastUsedAt: row.lastUsedAt.toISOString(),
        current: row.id === auth.sessionId,
      }));
    },

    async revokeOne(auth: Auth, sessionId: string): Promise<void> {
      const [row] = await db
        .select({ id: sessions.id })
        .from(sessions)
        .where(and(eq(sessions.id, sessionId), eq(sessions.userId, auth.userId), isNull(sessions.revokedAt)));
      // La session d'autrui est introuvable, pas interdite : son existence ne se devine pas.
      if (!row) throw new AppError('NOT_FOUND');
      await revokeSessions(db, { sessionId }, 'logout', clock());
    },

    async setUiLocale(auth: Auth, uiLocale: string): Promise<Me> {
      if (!(UI_LOCALES as readonly string[]).includes(uiLocale)) throw new AppError('UI_LOCALE_UNAVAILABLE');
      await db.update(users).set({ uiLocale }).where(eq(users.id, auth.userId));
      return me(auth);
    },
  };
}
export type AuthService = ReturnType<typeof createAuthService>;
