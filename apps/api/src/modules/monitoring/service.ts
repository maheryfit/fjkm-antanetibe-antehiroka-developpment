import {
  MS_PER_DAY,
  MS_PER_HOUR,
  PERCENT,
  type MonitorCheckDto,
  type MonitorDayDto,
  type MonitorIncidentDto,
  type MonitorRange,
  type MonitorResponseTimesDto,
  type MonitorSettings,
  type MonitorStatus,
  type MonitorSummaryDto,
} from '@fjkm/contracts';
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, sql } from 'drizzle-orm';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { monitorChecks, monitorIncidents, monitorResults, settings } from '../../db/schema/index.js';
import type { Auth } from '../../http/routes.js';
import { diff, writeAudit } from '../../lib/audit.js';
import { dayOf, type Clock } from '../../lib/clock.js';
import { AppError } from '../../lib/errors.js';
import { withinDays } from '../../lib/list-query.js';
import type { Meta } from '../roles/service.js';
import { SETTING_KEYS, readSettings } from './settings.js';

const DAYS_SHOWN = 30;
/** Fenêtre et largeur d'un point de la courbe des temps de réponse ; `30d` suit les jours du fuseau d'affichage. */
const RANGES: Record<MonitorRange, { days: number; hours: number }> = { '24h': { days: 1, hours: 1 }, '7d': { days: 7, hours: 4 }, '30d': { days: DAYS_SHOWN, hours: 0 } };

const round2 = (value: number) => Math.round(value * PERCENT) / PERCENT;
const uptimeOf = (total: number, down: number) => (total === 0 ? null : round2(((total - down) / total) * PERCENT));
const averageOf = (sum: number, count: number) => (count === 0 ? null : Math.round(sum / count));
const sum = <T>(rows: T[], pick: (row: T) => number) => rows.reduce((total, row) => total + pick(row), 0);
/** `Map.groupBy` n'est pas dans la bibliothèque TypeScript visée par l'API. */
const groupBy = <T, K>(rows: T[], keyOf: (row: T) => K): Map<K, T[]> => {
  const groups = new Map<K, T[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return groups;
};

export function createMonitoringService({ config, db, clock }: { config: Config; db: Database; clock: Clock }) {
  const ago = (days: number) => new Date(clock().getTime() - days * MS_PER_DAY);
  const downMinutes = (measures: number) => Math.round((measures * config.monitor.intervalSeconds) / 60);

  /** Mesures regroupées par cible et par heure (UTC) : une seule lecture pour toutes les vues. */
  async function hours(from: Date, to?: Date) {
    const hour = sql<string>`date_format(${monitorResults.ts}, '%Y-%m-%dT%H:00:00Z')`;
    const rows = await db
      .select({
        checkId: monitorResults.checkId,
        kind: monitorChecks.kind,
        hour,
        total: sql<number>`count(*)`,
        down: sql<number>`sum(${monitorResults.status} = 'down')`,
        degraded: sql<number>`sum(${monitorResults.status} = 'degraded')`,
        msSum: sql<number>`coalesce(sum(${monitorResults.responseMs}), 0)`,
        msCount: sql<number>`count(${monitorResults.responseMs})`,
      })
      .from(monitorResults)
      .innerJoin(monitorChecks, eq(monitorChecks.id, monitorResults.checkId))
      .where(and(gte(monitorResults.ts, from), to && lt(monitorResults.ts, to)))
      .groupBy(monitorResults.checkId, monitorChecks.kind, hour)
      .orderBy(asc(hour));
    return rows.map((row) => ({
      ...row,
      total: Number(row.total),
      down: Number(row.down),
      degraded: Number(row.degraded),
      msSum: Number(row.msSum),
      msCount: Number(row.msCount),
    }));
  }
  type Hour = Awaited<ReturnType<typeof hours>>[number];
  /** Les temps de réponse ne comptent que les pages et l'API : une résolution DNS fausserait la moyenne. */
  const web = (rows: Hour[]) => rows.filter((row) => row.kind === 'http');
  const averageMs = (rows: Hour[]) => averageOf(sum(web(rows), (row) => row.msSum), sum(web(rows), (row) => row.msCount));
  /** Minutes d'indisponibilité : la cible la plus touchée, pour ne pas compter deux fois la même panne. */
  const worstDown = (rows: Hour[]) => {
    const byCheck = new Map<string, number>();
    for (const row of rows) byCheck.set(row.checkId, (byCheck.get(row.checkId) ?? 0) + row.down);
    return downMinutes(Math.max(0, ...byCheck.values()));
  };

  async function checks(): Promise<MonitorCheckDto[]> {
    const rows = await db.select().from(monitorChecks).orderBy(asc(monitorChecks.id));
    const measured = await hours(ago(DAYS_SHOWN));
    return Promise.all(
      rows.map(async (check) => {
        const [last] = await db
          .select()
          .from(monitorResults)
          .where(eq(monitorResults.checkId, check.id))
          .orderBy(desc(monitorResults.ts), desc(monitorResults.id))
          .limit(1);
        const own = measured.filter((row) => row.checkId === check.id);
        return {
          key: check.key,
          name: check.name,
          kind: check.kind,
          target: check.target,
          enabled: check.enabled,
          uptime30d: uptimeOf(sum(own, (row) => row.total), sum(own, (row) => row.down)),
          last: last
            ? { ts: last.ts.toISOString(), status: last.status, responseMs: last.responseMs, httpStatus: last.httpStatus, sslDaysLeft: last.sslDaysLeft, error: last.error }
            : null,
        };
      }),
    );
  }

  return {
    checks,
    async check(key: string): Promise<MonitorCheckDto> {
      const found = (await checks()).find((check) => check.key === key);
      if (!found) throw new AppError('NOT_FOUND');
      return found;
    },

    async summary(): Promise<MonitorSummaryDto> {
      const [{ value }, current, previous, targets] = await Promise.all([
        readSettings(db, config),
        hours(ago(DAYS_SHOWN)),
        hours(ago(2 * DAYS_SHOWN), ago(DAYS_SHOWN)),
        checks(),
      ]);
      const where = and(
        eq(monitorChecks.kind, 'http'),
        gte(monitorResults.ts, ago(DAYS_SHOWN)),
        isNotNull(monitorResults.responseMs),
      );
      const slice = () => db.select({ ms: monitorResults.responseMs }).from(monitorResults).innerJoin(monitorChecks, eq(monitorChecks.id, monitorResults.checkId)).where(where);
      const count = sum(web(current), (row) => row.msCount);
      // p95 au rang le plus proche.
      const [p95] = count === 0 ? [] : await slice().orderBy(asc(monitorResults.responseMs)).limit(1).offset(Math.ceil(count * 0.95) - 1);

      const lasts = targets.flatMap((target) => (target.enabled && target.last ? [target.last] : []));
      const uptime30d = uptimeOf(sum(current, (row) => row.total), sum(current, (row) => row.down));
      const certificates = lasts.flatMap((last) => (last.sslDaysLeft === null ? [] : [last.sslDaysLeft]));
      let status: MonitorStatus | null = null;
      if (lasts.length > 0) {
        const degraded = lasts.some((last) => last.status === 'degraded') || (uptime30d !== null && uptime30d < value.thresholds.uptimeMin);
        status = lasts.some((last) => last.status === 'down') ? 'down' : degraded ? 'degraded' : 'ok';
      }
      return {
        status,
        uptime30d,
        previousUptime30d: uptimeOf(sum(previous, (row) => row.total), sum(previous, (row) => row.down)),
        avgMs: averageMs(current),
        previousAvgMs: averageMs(previous),
        p95Ms: p95?.ms ?? null,
        sslDaysLeft: certificates.length ? Math.min(...certificates) : null,
        downMinutes: worstDown(current),
        lastCheckedAt: lasts.map((last) => last.ts).sort().at(-1) ?? null,
      };
    },

    async days(): Promise<MonitorDayDto[]> {
      const zone = config.app.displayTimezone;
      const measured = await hours(ago(DAYS_SHOWN));
      const byDay = groupBy(measured, (row) => dayOf(new Date(row.hour), zone));
      return Array.from({ length: DAYS_SHOWN }, (_, index) => {
        const date = dayOf(ago(DAYS_SHOWN - 1 - index), zone);
        const rows = byDay.get(date) ?? [];
        const status: MonitorStatus | null =
          rows.length === 0 ? null : rows.some((row) => row.down > 0) ? 'down' : rows.some((row) => row.degraded > 0) ? 'degraded' : 'ok';
        return { date, status, downMinutes: worstDown(rows), avgMs: averageMs(rows) };
      });
    },

    async responseTimes(range: MonitorRange): Promise<MonitorResponseTimesDto> {
      const { days, hours: width } = RANGES[range];
      const [{ value }, measured] = await Promise.all([readSettings(db, config), hours(ago(days))]);
      const bucket = (row: Hour) =>
        width === 0 ? dayOf(new Date(row.hour), config.app.displayTimezone) : Math.floor(Date.parse(row.hour) / (width * MS_PER_HOUR));
      const points = [...groupBy(web(measured), bucket).values()].flatMap((rows) => {
        const ms = averageMs(rows);
        const first = rows[0];
        return ms === null || !first ? [] : [{ ts: new Date(first.hour).toISOString(), ms }];
      });
      return { slowMs: value.thresholds.slowMs, points };
    },

    async incidents(query: {
      range: string;
      status?: 'open' | 'resolved' | undefined;
      page: number;
      pageSize: number;
      from?: string | undefined;
      to?: string | undefined;
      'filter[severity]'?: 'degraded' | 'down' | undefined;
      'filter[check]'?: string | undefined;
    }) {
      const severity = query['filter[severity]'];
      const check = query['filter[check]'];
      const where = and(
        query.range === '0' ? undefined : gte(monitorIncidents.startedAt, ago(Number(query.range))),
        withinDays(monitorIncidents.startedAt, query, config.app.displayTimezone),
        query.status && (query.status === 'open' ? isNull(monitorIncidents.endedAt) : isNotNull(monitorIncidents.endedAt)),
        severity ? eq(monitorIncidents.severity, severity) : undefined,
        check ? inArray(monitorIncidents.checkId, db.select({ id: monitorChecks.id }).from(monitorChecks).where(eq(monitorChecks.key, check))) : undefined,
      );
      const rows = await db
        .select({ incident: monitorIncidents, key: monitorChecks.key, name: monitorChecks.name })
        .from(monitorIncidents)
        .innerJoin(monitorChecks, eq(monitorChecks.id, monitorIncidents.checkId))
        .where(where)
        .orderBy(desc(monitorIncidents.startedAt), desc(monitorIncidents.id))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize);
      const [counted] = await db.select({ total: sql<number>`count(*)` }).from(monitorIncidents).where(where);
      const total = Number(counted?.total ?? 0);
      const data: MonitorIncidentDto[] = rows.map(({ incident, key, name }) => ({
        id: incident.id,
        checkKey: key,
        checkName: name,
        severity: incident.severity,
        summary: incident.summary,
        startedAt: incident.startedAt.toISOString(),
        endedAt: incident.endedAt?.toISOString() ?? null,
        alertedAt: incident.alertedAt?.toISOString() ?? null,
      }));
      return { data, meta: { page: query.page, pageSize: query.pageSize, total, totalPages: Math.ceil(total / query.pageSize) } };
    },

    settings: () => readSettings(db, config),

    async updateSettings(auth: Auth, expected: number, next: MonitorSettings, request: Meta) {
      await db.transaction(async (tx) => {
        const { value, version } = await readSettings(tx, config, { lock: true });
        if (version !== expected) throw new AppError('CONFLICT_VERSION');
        for (const part of ['thresholds', 'alerts'] as const) {
          await tx
            .insert(settings)
            .values({ key: SETTING_KEYS[part], value: next[part], updatedBy: auth.userId })
            .onDuplicateKeyUpdate({ set: { value: next[part], updatedBy: auth.userId } });
        }
        const changes = diff(value, next, ['thresholds', 'alerts']);
        await writeAudit(tx, { userId: auth.userId, action: 'update', entity: 'settings', entityId: null, changes, ip: request.ip, requestId: request.requestId }, clock());
      });
      return readSettings(db, config);
    },
  };
}
export type MonitoringService = ReturnType<typeof createMonitoringService>;
