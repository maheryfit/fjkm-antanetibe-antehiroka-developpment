import type { ContentMeta } from '@fjkm/contracts';
import { and, eq, inArray, isNotNull, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { Logger } from 'pino';
import type { Database } from '../../db/client.js';
import { users } from '../../db/schema/index.js';
import type { Auth } from '../../http/routes.js';
import { diff, writeAudit } from '../../lib/audit.js';
import type { Clock } from '../../lib/clock.js';
import { isDuplicate } from '../../lib/db-errors.js';
import { AppError } from '../../lib/errors.js';
import { sortBy } from '../../lib/list-query.js';
import type { Revalidator } from '../../lib/revalidate.js';
import type { Meta } from '../roles/service.js';
import type { Input, ResourceDef, Row, Tx } from './definition.js';

export interface ContentDependencies {
  db: Database;
  clock: Clock;
  ids: () => string;
  logger: Logger;
  revalidator: Revalidator;
}

const toNull = (value: unknown) => (value === '' ? null : value);
const normalize = (input: Input): Input => Object.fromEntries(Object.entries(input).map(([key, value]) => [key, toNull(value)]));
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function createResourceService(def: ResourceDef, { db, clock, ids, logger, revalidator }: ContentDependencies) {
  const { table } = def;
  const conflict = (error: unknown) =>
    isDuplicate(error)
      ? new AppError('CONFLICT_UNIQUE', { errors: [{ field: def.conflictField, code: 'taken', message: 'Value already used.' }] })
      : error;

  const creatorsOf = async (rows: Row[]) => {
    const wanted = [...new Set(rows.flatMap((row) => (row.createdBy ? [row.createdBy] : [])))];
    if (wanted.length === 0) return new Map<string, string>();
    const found = await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, wanted));
    return new Map(found.map((user) => [user.id, user.name]));
  };

  const dtoOf = (row: Row, creators: Map<string, string>): ContentMeta & Input => ({
    id: row.id,
    status: row.status,
    version: row.version,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    createdBy: row.createdBy ? { id: row.createdBy, name: creators.get(row.createdBy) ?? '' } : null,
    deletedAt: row.deletedAt?.toISOString() ?? null,
    ...def.toDto(row),
  });

  const find = async (id: string): Promise<Row | undefined> => {
    const [row] = (await db.select().from(table).where(and(eq(table.id, id), isNull(table.deletedAt)))) as Row[];
    return row;
  };
  const lock = async (tx: Tx, id: string, deleted = false): Promise<Row> => {
    const [row] = (await tx
      .select()
      .from(table)
      .where(and(eq(table.id, id), deleted ? isNotNull(table.deletedAt) : isNull(table.deletedAt)))
      .for('update')) as Row[];
    if (!row) throw new AppError('NOT_FOUND');
    return row;
  };

  const write = async (auth: Auth, meta: Meta, action: string, id: string, work: (tx: Tx, now: Date) => Promise<{ touched: boolean; before?: Row; changes?: Record<string, unknown> }>) => {
    const outcome = await db
      .transaction(
        async (tx) => {
          const now = clock();
          const { touched, before, changes } = await work(tx, now);
          if (touched) {
            await writeAudit(tx, { userId: auth.userId, action, entity: def.name, entityId: id, ip: meta.ip, requestId: meta.requestId, ...(changes && { changes }) }, ids(), now);
          }
          const [after] = (await tx.select().from(table).where(eq(table.id, id))) as Row[];
          // Le public est concerné quand l'élément l'était avant ou l'est après.
          return { visible: touched && (before?.status === 'published' || after?.status === 'published') };
        },
        { isolationLevel: 'read committed' },
      )
      .catch((error: unknown) => {
        throw conflict(error);
      });
    // Sans attendre : la réponse ne dépend jamais de la landing.
    if (outcome.visible) void revalidator.revalidate([...def.tags]).catch((error: unknown) => logger.warn({ err: error }, 'revalidation en échec'));
  };

  const stamp = (auth: Auth, now: Date) => ({ updatedBy: auth.userId, updatedAt: now });

  async function get(id: string) {
    const row = await find(id);
    if (!row) throw new AppError('NOT_FOUND');
    return dtoOf(row, await creatorsOf([row]));
  }

  return {
    get,

    async list(query: Input) {
      const page = Number(query.page);
      const pageSize = Number(query.pageSize);
      const filters: (SQL | undefined)[] = [query.deleted ? isNotNull(table.deletedAt) : isNull(table.deletedAt), ...(def.filters?.(query) ?? [])];
      if (query.status) filters.push(eq(table.status, query.status));
      // LOCATE suit la collation (casse et accents ignorés) et ne connaît pas de caractère joker.
      if (typeof query.q === 'string' && query.q) filters.push(or(...def.search.map((column) => sql`locate(${query.q}, ${column}) > 0`)));
      const where = and(...filters);
      const found = (await db
        .select()
        .from(table)
        .where(where)
        .orderBy(...sortBy(query.sort as string | undefined, def.sortable, def.defaultSort), table.id)
        .limit(pageSize)
        .offset((page - 1) * pageSize)) as Row[];
      const [{ total } = { total: 0 }] = await db.select({ total: sql<number>`count(*)` }).from(table).where(where);
      const creators = await creatorsOf(found);
      return { data: found.map((row) => dtoOf(row, creators)), meta: { page, pageSize, total: Number(total), totalPages: Math.ceil(Number(total) / pageSize) } };
    },

    async create(auth: Auth, raw: Input, meta: Meta) {
      const input = normalize(raw);
      const id = ids();
      await write(auth, meta, 'create', id, async (tx, now) => {
        await def.beforeSave?.(tx, input, undefined);
        const values = Object.fromEntries(def.fields.map((key) => [key, input[key] ?? null]));
        const slug = def.slug ? { [def.slug.column]: def.slug.from(input) || id.toLowerCase() } : {};
        await tx.insert(table).values({ id, ...values, ...slug, status: 'draft', version: 1, createdBy: auth.userId, createdAt: now, ...stamp(auth, now) } as never);
        return { touched: true, changes: diff({}, values, def.fields) };
      });
      return get(id);
    },

    async update(auth: Auth, id: string, expected: number, raw: Input, meta: Meta) {
      const patch = normalize(raw);
      await write(auth, meta, 'update', id, async (tx, now) => {
        const current = await lock(tx, id);
        if (current.version !== expected) throw new AppError('CONFLICT_VERSION');
        await def.beforeSave?.(tx, patch, current);
        const changed = def.fields.filter((key) => patch[key] !== undefined && !same(patch[key], current[key]));
        if (changed.length === 0) return { touched: false };
        const set = Object.fromEntries(changed.map((key) => [key, patch[key]]));
        await tx.update(table).set({ ...set, version: current.version + 1, ...stamp(auth, now) } as never).where(eq(table.id, id));
        return { touched: true, before: current, changes: diff(current, set, changed) };
      });
      return get(id);
    },

    async remove(auth: Auth, id: string, expected: number, meta: Meta) {
      await write(auth, meta, 'delete', id, async (tx, now) => {
        const current = await lock(tx, id);
        if (current.version !== expected) throw new AppError('CONFLICT_VERSION');
        await tx.update(table).set({ deletedAt: now, version: current.version + 1, ...stamp(auth, now) } as never).where(eq(table.id, id));
        return { touched: true, before: current };
      });
    },

    async restore(auth: Auth, id: string, meta: Meta) {
      await write(auth, meta, 'restore', id, async (tx, now) => {
        const current = await lock(tx, id, true);
        await tx.update(table).set({ deletedAt: null, version: current.version + 1, ...stamp(auth, now) } as never).where(eq(table.id, id));
        return { touched: true, before: current };
      });
      return get(id);
    },

    async setStatus(auth: Auth, id: string, status: 'draft' | 'published', meta: Meta) {
      await write(auth, meta, status === 'published' ? 'publish' : 'unpublish', id, async (tx, now) => {
        const current = await lock(tx, id);
        if (current.status === status) return { touched: false };
        await tx
          .update(table)
          .set({ status, publishedAt: status === 'published' ? now : null, version: current.version + 1, ...stamp(auth, now) } as never)
          .where(eq(table.id, id));
        return { touched: true, before: current, changes: { status: [current.status, status] } };
      });
      return get(id);
    },
  };
}
export type ResourceService = ReturnType<typeof createResourceService>;
