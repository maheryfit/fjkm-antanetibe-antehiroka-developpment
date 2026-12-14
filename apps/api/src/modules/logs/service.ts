import type { AuditDto, ConnectionLogDto, ErrorLogDto } from '@fjkm/contracts';
import { and, desc, eq, gte, inArray, isNotNull, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { auditLog, connectionLogs, errorLogs, users } from '../../db/schema/index.js';
import type { Auth } from '../../http/routes.js';
import { writeAudit } from '../../lib/audit.js';
import type { Clock } from '../../lib/clock.js';
import { csvDocument } from '../../lib/csv.js';
import { AppError } from '../../lib/errors.js';
import { contains, withinDays } from '../../lib/list-query.js';
import type { Meta } from '../roles/service.js';

export interface LogQuery {
  range: string;
  q?: string | undefined;
  page: number;
  pageSize: number;
  event?: string | undefined;
  level?: string | undefined;
  source?: string | undefined;
  status?: 'open' | 'resolved' | undefined;
  from?: string | undefined;
  to?: string | undefined;
  'filter[account]'?: string | undefined;
  'filter[ip]'?: string | undefined;
  'filter[device]'?: string | undefined;
  'filter[path]'?: string | undefined;
  'filter[message]'?: string | undefined;
}

const DAY_MS = 86_400_000;
/** Recherche globale : le texte dans l'une des colonnes. */
const anyOf = (q: string, columns: Parameters<typeof eq>[0][]) => or(...columns.map((column) => sql`locate(${q}, ${column}) > 0`));
const meta = (query: LogQuery, total: number) => ({ page: query.page, pageSize: query.pageSize, total, totalPages: Math.ceil(total / query.pageSize) });

export function createLogService({ config, db, clock }: { config: Config; db: Database; clock: Clock }) {
  const since = (range: string) => (range === '0' ? undefined : new Date(clock().getTime() - Number(range) * DAY_MS));

  const zone = config.app.displayTimezone;
  /** La colonne « compte » montre le nom et l'adresse : le filtre porte sur les deux. */
  const account = (value: string | undefined) =>
    value ? or(contains(connectionLogs.email, value), inArray(connectionLogs.userId, db.select({ id: users.id }).from(users).where(contains(users.name, value)))) : undefined;

  function connectionWhere(query: LogQuery): SQL | undefined {
    const from = since(query.range);
    return and(
      from && gte(connectionLogs.ts, from),
      withinDays(connectionLogs.ts, query, zone),
      query.event ? eq(connectionLogs.event, query.event as ConnectionLogDto['event']) : undefined,
      query.q ? anyOf(query.q, [connectionLogs.email, connectionLogs.ip, connectionLogs.city]) : undefined,
      account(query['filter[account]']),
      contains(connectionLogs.ip, query['filter[ip]']),
      contains(connectionLogs.userAgent, query['filter[device]']),
    );
  }
  function errorWhere(query: LogQuery): SQL | undefined {
    const from = since(query.range);
    return and(
      from && gte(errorLogs.lastSeenAt, from),
      withinDays(errorLogs.lastSeenAt, query, zone),
      query.level ? eq(errorLogs.level, query.level as ErrorLogDto['level']) : undefined,
      query.source ? eq(errorLogs.source, query.source as ErrorLogDto['source']) : undefined,
      query.status && (query.status === 'open' ? isNull(errorLogs.resolvedAt) : isNotNull(errorLogs.resolvedAt)),
      query.q ? anyOf(query.q, [errorLogs.message, errorLogs.path]) : undefined,
      contains(errorLogs.path, query['filter[path]']),
      contains(errorLogs.message, query['filter[message]']),
    );
  }

  const connectionRows = async (query: LogQuery, limit: number, offset: number): Promise<ConnectionLogDto[]> => {
    const found = await db
      .select({ log: connectionLogs, userName: users.name })
      .from(connectionLogs)
      .leftJoin(users, eq(users.id, connectionLogs.userId))
      .where(connectionWhere(query))
      .orderBy(desc(connectionLogs.ts), desc(connectionLogs.id))
      .limit(limit)
      .offset(offset);
    return found.map(({ log, userName }) => ({
      id: log.id,
      ts: log.ts.toISOString(),
      email: log.email,
      userName,
      event: log.event,
      ip: log.ip,
      country: log.country,
      city: log.city,
      userAgent: log.userAgent,
      reason: log.reason,
    }));
  };
  const errorRows = async (query: LogQuery, limit: number, offset: number): Promise<ErrorLogDto[]> => {
    const found = await db.select().from(errorLogs).where(errorWhere(query)).orderBy(desc(errorLogs.lastSeenAt), desc(errorLogs.id)).limit(limit).offset(offset);
    return found.map((row) => ({
      id: row.id,
      source: row.source,
      level: row.level,
      code: row.code,
      path: row.path,
      message: row.message,
      stack: row.stack,
      occurrences: row.occurrences,
      firstSeenAt: row.firstSeenAt.toISOString(),
      lastSeenAt: row.lastSeenAt.toISOString(),
      resolvedAt: row.resolvedAt?.toISOString() ?? null,
    }));
  };
  const count = async (table: typeof connectionLogs | typeof errorLogs, where: SQL | undefined) => {
    const [row] = await db.select({ total: sql<number>`count(*)` }).from(table).where(where);
    return Number(row?.total ?? 0);
  };
  const offsetOf = (query: LogQuery) => (query.page - 1) * query.pageSize;

  return {
    async connections(query: LogQuery) {
      return { data: await connectionRows(query, query.pageSize, offsetOf(query)), meta: meta(query, await count(connectionLogs, connectionWhere(query))) };
    },
    async errors(query: LogQuery) {
      return { data: await errorRows(query, query.pageSize, offsetOf(query)), meta: meta(query, await count(errorLogs, errorWhere(query))) };
    },
    /** Lecture du journal d'audit (API.md §7), du plus récent au plus ancien. */
    async audits(query: { range: string; page: number; pageSize: number; entity?: string | undefined; entityId?: string | undefined; userId?: string | undefined }) {
      const from = since(query.range);
      const where = and(
        from && gte(auditLog.ts, from),
        query.entity ? eq(auditLog.entity, query.entity) : undefined,
        query.entityId ? eq(auditLog.entityId, query.entityId) : undefined,
        query.userId ? eq(auditLog.userId, query.userId) : undefined,
      );
      const found = await db
        .select({ entry: auditLog, userName: users.name })
        .from(auditLog)
        .leftJoin(users, eq(users.id, auditLog.userId))
        .where(where)
        .orderBy(desc(auditLog.ts), desc(auditLog.id))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize);
      const [counted] = await db.select({ total: sql<number>`count(*)` }).from(auditLog).where(where);
      const total = Number(counted?.total ?? 0);
      const data: AuditDto[] = found.map(({ entry, userName }) => ({
        id: entry.id,
        ts: entry.ts.toISOString(),
        userId: entry.userId,
        userName,
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId,
        changes: (entry.changes as AuditDto['changes']) ?? null,
        ip: entry.ip,
        requestId: entry.requestId,
      }));
      return { data, meta: { page: query.page, pageSize: query.pageSize, total, totalPages: Math.ceil(total / query.pageSize) } };
    },
    async exportConnections(query: LogQuery) {
      const head = ['ts', 'email', 'userName', 'event', 'ip', 'country', 'city', 'userAgent', 'reason'] as const;
      const rows = await connectionRows(query, config.exports.maxRows, 0);
      return csvDocument(head, rows.map((row) => head.map((key) => row[key])));
    },
    async exportErrors(query: LogQuery) {
      const head = ['lastSeenAt', 'level', 'source', 'code', 'path', 'message', 'occurrences', 'firstSeenAt', 'resolvedAt'] as const;
      const rows = await errorRows(query, config.exports.maxRows, 0);
      return csvDocument(head, rows.map((row) => head.map((key) => row[key])));
    },
    async resolve(auth: Auth, id: string, resolved: boolean, request: Meta) {
      await db.transaction(async (tx) => {
        const [row] = await tx.select({ id: errorLogs.id }).from(errorLogs).where(eq(errorLogs.id, id)).for('update');
        if (!row) throw new AppError('NOT_FOUND');
        const now = clock();
        await tx.update(errorLogs).set({ resolvedAt: resolved ? now : null, resolvedBy: resolved ? auth.userId : null }).where(eq(errorLogs.id, id));
        await writeAudit(tx, { userId: auth.userId, action: resolved ? 'resolve' : 'reopen', entity: 'error_logs', entityId: id, ip: request.ip, requestId: request.requestId }, now);
      });
      const [row] = await db.select().from(errorLogs).where(eq(errorLogs.id, id));
      return { id, resolvedAt: row?.resolvedAt?.toISOString() ?? null };
    },
  };
}
