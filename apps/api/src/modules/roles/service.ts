import { insertedId } from '../../db/client.js';
import { canDo, exceeds, MatrixError, MODULE_ACTIONS, MODULES, normalizeMatrix, type ActionId, type ModuleId, type RoleDto } from '@fjkm/contracts';
import { eq } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { roles } from '../../db/schema/index.js';
import type { Auth } from '../../http/routes.js';
import { writeAudit } from '../../lib/audit.js';
import type { Clock } from '../../lib/clock.js';
import { isDuplicate } from '../../lib/db-errors.js';
import { AppError } from '../../lib/errors.js';
import { loadMatrix, type PermissionCache } from '../../middleware/authorize.js';
import { actorOf, assertMayHandle, type Actor } from './authority.js';
import { allRoles, findRole, isRoleUsed, lockRole, permissionIds, replacePermissions, userCounts } from './repository.js';

export interface RoleDependencies {
  db: Database;
  clock: Clock;
  ids: () => string;
  permissions: PermissionCache;
}

export interface Meta {
  ip: string;
  requestId: string;
}

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Role = typeof roles.$inferSelect;

const nameTaken = (error: unknown) =>
  isDuplicate(error)
    ? new AppError('CONFLICT_UNIQUE', { errors: [{ field: 'name', code: 'taken', message: 'Name already used.' }] })
    : error;

const granted = (matrix: RoleDto['permissions']) =>
  MODULES.flatMap((module) => MODULE_ACTIONS[module].filter((action) => canDo(matrix, module, action)).map((action) => `${module}:${action}`));

export function createRoleService({ db, clock, ids, permissions }: RoleDependencies) {
  const write = <T>(auth: Auth, work: (tx: Tx, actor: Actor, now: Date) => Promise<T>) =>
    db.transaction(async (tx) => work(tx, await actorOf(tx, auth), clock()), { isolationLevel: 'read committed' });

  const audit = (tx: Tx, auth: Auth, meta: Meta, action: string, entityId: string, changes?: Record<string, unknown>) =>
    writeAudit(tx, { userId: auth.userId, action, entity: 'roles', entityId, ip: meta.ip, requestId: meta.requestId, ...(changes && { changes }) }, clock());

  /** Rôle modifiable par cette personne, verrouillé jusqu'à la fin de la transaction. */
  async function editable(tx: Tx, actor: Actor, id: string): Promise<Role> {
    const role = await lockRole(tx, id);
    if (!role) throw new AppError('NOT_FOUND');
    if (role.isLocked) throw new AppError('ROLE_LOCKED');
    await assertMayHandle(tx, actor, role);
    return role;
  }

  async function dto(role: Role, counts: Map<string, number>): Promise<RoleDto> {
    return {
      id: role.id,
      key: role.key,
      name: role.name,
      description: role.description,
      isLocked: role.isLocked,
      userCount: counts.get(role.id) ?? 0,
      permissions: await loadMatrix(db, role.id),
    };
  }

  async function get(id: string): Promise<RoleDto> {
    const role = await findRole(db, id);
    if (!role) throw new AppError('NOT_FOUND');
    return dto(role, await userCounts(db));
  }

  return {
    async list(): Promise<RoleDto[]> {
      const [rows, counts] = await Promise.all([allRoles(db), userCounts(db)]);
      return Promise.all(rows.map((role) => dto(role, counts)));
    },

    async create(auth: Auth, input: { name: string; description?: string | undefined; copyFromRoleId?: string | undefined }, meta: Meta): Promise<RoleDto> {
      let id = '';
      await write(auth, async (tx, actor, now) => {
        let copied: string[] = [];
        if (input.copyFromRoleId) {
          const source = await findRole(tx, input.copyFromRoleId);
          if (!source) throw new AppError('VALIDATION_ERROR', { errors: [{ field: 'copyFromRoleId', code: 'invalid', message: 'Unknown role.' }] });
          await assertMayHandle(tx, actor, source);
          const matrix = await loadMatrix(tx, source.id);
          copied = await permissionIds(tx, (module, action) => canDo(matrix, module as ModuleId, action as ActionId));
        }
        // La clé n'est jamais affichée : aléatoire, elle reste unique après un renommage.
        id = insertedId(await tx.insert(roles).values({ key: ids().toLowerCase(), name: input.name, description: input.description ?? null, createdAt: now, updatedAt: now }));
        await replacePermissions(tx, id, copied);
        await audit(tx, auth, meta, 'create', id, { name: [null, input.name] });
      }).catch((error: unknown) => {
        throw nameTaken(error);
      });
      return get(id);
    },

    async update(auth: Auth, id: string, patch: { name?: string | undefined; description?: string | undefined }, meta: Meta): Promise<RoleDto> {
      await write(auth, async (tx, actor, now) => {
        const role = await editable(tx, actor, id);
        const next = { name: patch.name ?? role.name, description: patch.description ?? role.description };
        await tx.update(roles).set({ ...next, updatedAt: now }).where(eq(roles.id, id));
        await audit(tx, auth, meta, 'update', id, { name: [role.name, next.name], description: [role.description, next.description] });
      }).catch((error: unknown) => {
        throw nameTaken(error);
      });
      return get(id);
    },

    async setPermissions(auth: Auth, id: string, input: Record<string, Record<string, boolean>>, meta: Meta): Promise<RoleDto> {
      await write(auth, async (tx, actor) => {
        await editable(tx, actor, id);
        let matrix: RoleDto['permissions'];
        try {
          matrix = normalizeMatrix(input);
        } catch (error) {
          if (!(error instanceof MatrixError)) throw error;
          throw new AppError('VALIDATION_ERROR', {
            errors: error.fields.map((field) => ({ field: `permissions.${field}`, code: 'unknown_field', message: 'Unknown permission.' })),
          });
        }
        if (!actor.isAdmin && exceeds(matrix, actor.matrix)) throw new AppError('FORBIDDEN');
        const before = granted(await loadMatrix(tx, id));
        await replacePermissions(tx, id, await permissionIds(tx, (module, action) => canDo(matrix, module as ModuleId, action as ActionId)));
        await audit(tx, auth, meta, 'permissions', id, { permissions: [before, granted(matrix)] });
      });
      // Après la validation : la requête suivante relit les droits.
      permissions.invalidate(id);
      return get(id);
    },

    async remove(auth: Auth, id: string, meta: Meta): Promise<void> {
      await write(auth, async (tx, actor) => {
        const role = await editable(tx, actor, id);
        if (await isRoleUsed(tx, id)) throw new AppError('ROLE_IN_USE');
        await tx.delete(roles).where(eq(roles.id, id));
        await audit(tx, auth, meta, 'delete', id, { name: [role.name, null] });
      });
      permissions.invalidate(id);
    },
  };
}
export type RoleService = ReturnType<typeof createRoleService>;
