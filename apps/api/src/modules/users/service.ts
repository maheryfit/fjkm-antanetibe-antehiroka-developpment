import { insertedId } from '../../db/client.js';
import type { UserDto } from '@fjkm/contracts';
import { isUiLocale } from '@fjkm/i18n';
import { eq } from 'drizzle-orm';
import type { Logger } from 'pino';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { users } from '../../db/schema/index.js';
import type { Auth } from '../../http/routes.js';
import { writeAudit } from '../../lib/audit.js';
import type { Clock } from '../../lib/clock.js';
import { isDuplicate } from '../../lib/db-errors.js';
import { AppError } from '../../lib/errors.js';
import type { Mailer } from '../../lib/mailer.js';
import { adminLink, emailLocale, renderEmail } from '../auth/emails.js';
import { revokeSessions } from '../auth/repository.js';
import { issueUserToken } from '../auth/user-tokens.js';
import { ADMIN_ROLE, actorOf, assertMayHandle, type Actor } from '../roles/authority.js';
import { findRole } from '../roles/repository.js';
import type { Meta } from '../roles/service.js';
import { cancelTokens, findRecord, listRecords, lockAdmins, lockUser, toDto, type UserListQuery, type UserRecord } from './repository.js';

export interface UserDependencies {
  config: Config;
  db: Database;
  clock: Clock;
  ids: () => string;
  mailer: Mailer;
  logger: Logger;
}

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
interface Patch {
  name?: string | undefined;
  email?: string | undefined;
  roleId?: string | undefined;
  status?: 'active' | 'disabled' | undefined;
}
const PATCHABLE = ['name', 'email', 'roleId', 'status'] as const;

const emailTaken = (error: unknown) =>
  isDuplicate(error)
    ? new AppError('CONFLICT_UNIQUE', { errors: [{ field: 'email', code: 'taken', message: 'E-mail already used.' }] })
    : error;
const invalid = (field: string, code: string, message: string) => new AppError('VALIDATION_ERROR', { errors: [{ field, code, message }] });

export function createUserService({ config, db, clock, mailer, logger }: UserDependencies) {
  const write = <T>(auth: Auth, work: (tx: Tx, actor: Actor, now: Date) => Promise<T>) =>
    db.transaction(async (tx) => work(tx, await actorOf(tx, auth), clock()), { isolationLevel: 'read committed' });

  const audit = (tx: Tx, auth: Auth, meta: Meta, action: string, entityId: string, changes?: Record<string, unknown>) =>
    writeAudit(tx, { userId: auth.userId, action, entity: 'users', entityId, ip: meta.ip, requestId: meta.requestId, ...(changes && { changes }) }, clock());

  async function roleFor(tx: Tx, actor: Actor, roleId: string) {
    const role = await findRole(tx, roleId);
    if (!role) throw invalid('roleId', 'invalid', 'Unknown role.');
    await assertMayHandle(tx, actor, role);
    return role;
  }

  /** Compte que cette personne a le droit de toucher, verrouillé jusqu'à la fin de la transaction. */
  async function handled(tx: Tx, actor: Actor, id: string, deleted = false): Promise<UserRecord> {
    await lockUser(tx, id);
    const record = await findRecord(tx, id, deleted);
    if (!record) throw new AppError('NOT_FOUND');
    await assertMayHandle(tx, actor, record.role);
    return record;
  }

  const checkVersion = (record: UserRecord, expected: number) => {
    if (record.user.version !== expected) throw new AppError('CONFLICT_VERSION');
  };

  /** Le jeton est enregistré avant la réponse ; l'envoi se fait ensuite et une panne reste journalisée. */
  async function invite(id: string): Promise<void> {
    const record = await findRecord(db, id);
    if (!record) return;
    const { user } = record;
    const token = await issueUserToken(db, config, { userId: id, purpose: 'invite', now: clock() });
    const text = renderEmail('invite', emailLocale(config, user.uiLocale), {
      name: user.name,
      link: adminLink(config, 'invitation', token),
      hours: config.auth.inviteTtlHours,
    });
    void mailer.send({ to: user.email, ...text }).catch((error: unknown) => logger.error({ err: error }, 'courriel non envoyé'));
  }

  async function get(id: string): Promise<UserDto> {
    const record = await findRecord(db, id);
    if (!record) throw new AppError('NOT_FOUND');
    return toDto(record);
  }

  return {
    get,

    async list(query: UserListQuery) {
      const { rows, total } = await listRecords(db, query, config.app.displayTimezone);
      const meta = { page: query.page, pageSize: query.pageSize, total, totalPages: Math.ceil(total / query.pageSize) };
      return { data: rows.map(toDto), meta };
    },

    async create(auth: Auth, input: { name: string; email: string; roleId: string; uiLocale?: string | undefined }, meta: Meta): Promise<UserDto> {
      if (input.uiLocale && !isUiLocale(input.uiLocale)) throw new AppError('UI_LOCALE_UNAVAILABLE');
      let id = '';
      await write(auth, async (tx, actor, now) => {
        await roleFor(tx, actor, input.roleId);
        const { name, email, roleId } = input;
        id = insertedId(await tx.insert(users).values({ name, email, roleId, uiLocale: input.uiLocale ?? null, createdAt: now, updatedAt: now }));
        await audit(tx, auth, meta, 'create', id, { name: [null, name], email: [null, email], roleId: [null, roleId] });
      }).catch((error: unknown) => {
        throw emailTaken(error);
      });
      await invite(id);
      return get(id);
    },

    async update(auth: Auth, id: string, expected: number, patch: Patch, meta: Meta): Promise<UserDto> {
      await write(auth, async (tx, actor, now) => {
        const admins = await lockAdmins(tx);
        const record = await handled(tx, actor, id);
        const { user } = record;
        const roleChanged = patch.roleId !== undefined && patch.roleId !== user.roleId;
        const role = roleChanged ? await roleFor(tx, actor, patch.roleId ?? '') : record.role;
        checkVersion(record, expected);
        const losesAdmin = admins.includes(id) && (patch.status === 'disabled' || role.key !== ADMIN_ROLE);
        if (losesAdmin && admins.length <= 1) throw new AppError('LAST_ADMIN_PROTECTED');

        const changed = PATCHABLE.filter((field) => patch[field] !== undefined && patch[field] !== user[field]);
        const next = Object.fromEntries(changed.map((field) => [field, patch[field]])) as Partial<typeof users.$inferInsert>;
        await tx.update(users).set({ ...next, version: user.version + 1, updatedAt: now }).where(eq(users.id, id));
        const disabled = changed.includes('status') && patch.status === 'disabled';
        if (roleChanged || disabled) await revokeSessions(tx, { userId: id }, roleChanged ? 'role_changed' : 'user_disabled', now);
        if (disabled || changed.includes('email')) await cancelTokens(tx, id, now);
        await audit(tx, auth, meta, 'update', id, Object.fromEntries(changed.map((field) => [field, [user[field], patch[field]]])));
      }).catch((error: unknown) => {
        throw emailTaken(error);
      });
      return get(id);
    },

    async remove(auth: Auth, id: string, expected: number, meta: Meta): Promise<void> {
      await write(auth, async (tx, actor, now) => {
        const admins = await lockAdmins(tx);
        const record = await handled(tx, actor, id);
        checkVersion(record, expected);
        if (id === auth.userId) throw new AppError('SELF_DELETE_FORBIDDEN');
        if (admins.includes(id) && admins.length <= 1) throw new AppError('LAST_ADMIN_PROTECTED');
        await tx.update(users).set({ deletedAt: now, version: record.user.version + 1, updatedAt: now }).where(eq(users.id, id));
        await revokeSessions(tx, { userId: id }, 'user_disabled', now);
        await cancelTokens(tx, id, now);
        await audit(tx, auth, meta, 'delete', id);
      });
    },

    async restore(auth: Auth, id: string, meta: Meta): Promise<UserDto> {
      await write(auth, async (tx, actor, now) => {
        const record = await handled(tx, actor, id, true);
        await tx.update(users).set({ deletedAt: null, version: record.user.version + 1, updatedAt: now }).where(eq(users.id, id));
        await audit(tx, auth, meta, 'restore', id);
      }).catch((error: unknown) => {
        throw emailTaken(error);
      });
      return get(id);
    },

    async resendInvitation(auth: Auth, id: string, meta: Meta): Promise<void> {
      await write(auth, async (tx, actor) => {
        const { user } = await handled(tx, actor, id);
        if (user.passwordHash || user.status !== 'active') throw invalid('id', 'invitation_unavailable', 'No pending invitation.');
        await audit(tx, auth, meta, 'invite', id);
      });
      await invite(id);
    },

    async revokeSessions(auth: Auth, id: string, meta: Meta): Promise<void> {
      await write(auth, async (tx, actor, now) => {
        await handled(tx, actor, id);
        await revokeSessions(tx, { userId: id }, 'admin_revoked', now);
        await audit(tx, auth, meta, 'revoke_sessions', id);
      });
    },
  };
}
export type UserService = ReturnType<typeof createUserService>;
