import { COUNTRY_CODE, DAYS_PER_WEEK, MONTHS_PER_YEAR, MS_PER_SECOND, OTHER_COUNTRY_CODE, PERCENT, ANALYTICS_LIMITS, monthOf, monthRange, previousMonths, shiftMonth, type AnalyticsOverview, type ButtonClicks, type CountryShare, type HeatmapRow, type Month, type MonthlySeries, type PageEngagementRow, type SyncStatus } from '@fjkm/contracts';
import { and, desc, eq, gte, lt, sql } from 'drizzle-orm';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { analyticsMetrics, monitorIncidents } from '../../db/schema/index.js';
import { writeAudit } from '../../lib/audit.js';
import type { Clock } from '../../lib/clock.js';
import type { Logger } from 'pino';
import type { Auth } from '../../http/routes.js';
import { memoryCache, type AnalyticsCache } from './cache.js';
import { readSyncStatus, syncAnalytics } from './sync.js';

export interface AnalyticsDependencies {
  config: Config;
  db: Database;
  clock: Clock;
  logger: Logger;
  /** Cache partagé (Redis) ; absent : cache en mémoire du processus. */
  cache?: AnalyticsCache;
}
type MetricName = (typeof analyticsMetrics.metric.enumValues)[number];

/** Écart (ms) entre un fuseau et UTC à un instant donné. */
function offsetMs(at: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(at));
  const n = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second')) - Math.floor(at / MS_PER_SECOND) * MS_PER_SECOND;
}
/** Instant UTC du premier jour d'un mois à minuit dans le fuseau d'affichage. */
function monthStartUtc(month: Month, timeZone: string): Date {
  const guess = Date.parse(`${month}-01T00:00:00Z`);
  return new Date(guess - offsetMs(guess - offsetMs(guess, timeZone), timeZone));
}
const nextMonth = (month: Month): Month => shiftMonth(month, 1);

export function createAnalyticsService(deps: AnalyticsDependencies) {
  const { config, db, clock, logger } = deps;
  const zone = config.app.displayTimezone;
  const monthOrNow = (month?: Month): Month => month ?? monthOf(clock(), zone);

  // Les chiffres ne changent qu'à la synchronisation, qui vide le cache (Redis si configuré, sinon la mémoire du processus).
  const cache = deps.cache ?? memoryCache({ clock, ttlSeconds: config.analytics.cacheSeconds, maxEntries: config.analytics.cacheMaxEntries });
  const ttlMs = config.analytics.cacheSeconds * MS_PER_SECOND;
  const memo = <T>(key: string, compute: () => Promise<T>): Promise<T> => cache.remember(key, compute);
  const sum = (column: typeof analyticsMetrics.value) => sql<string>`SUM(${column})`;
  const inMonth = (metric: MetricName, month: Month) => {
    const { from, to } = monthRange(month);
    return and(eq(analyticsMetrics.metric, metric), gte(analyticsMetrics.metricDate, from), sql`${analyticsMetrics.metricDate} <= ${to}`);
  };

  /** Somme de la mesure pour chacun des mois demandés (`null` quand GA4 n'a rien enregistré ce mois-là). */
  async function monthlySums(metric: MetricName, months: Month[]): Promise<(number | null)[]> {
    const first = months[0];
    const last = months.at(-1);
    if (!first || !last) return [];
    const ym = sql<string>`DATE_FORMAT(${analyticsMetrics.metricDate}, '%Y-%m')`;
    const found = await db
      .select({ ym, total: sum(analyticsMetrics.value) })
      .from(analyticsMetrics)
      .where(and(eq(analyticsMetrics.metric, metric), gte(analyticsMetrics.metricDate, monthRange(first).from), sql`${analyticsMetrics.metricDate} <= ${monthRange(last).to}`))
      .groupBy(ym);
    const byMonth = new Map(found.map((row) => [row.ym, Number(row.total)]));
    return months.map((month) => byMonth.get(month) ?? null);
  }

  /** Comme `monthlySums`, avec zéro quand GA4 n'a rien. */
  async function monthlyTotals(metric: MetricName, months: Month[]): Promise<number[]> {
    return (await monthlySums(metric, months)).map((total) => total ?? 0);
  }

  /** Secondes d'engagement par visiteur et par mois : `null` sans durée mesurée ou sans visiteur, jamais zéro ni NaN. */
  async function engagementAverages(months: Month[]): Promise<(number | null)[]> {
    const [seconds, visitors] = await Promise.all([monthlySums('engagement_seconds', months), monthlySums('visitors', months)]);
    return months.map((_, index) => {
      const total = seconds[index];
      const people = visitors[index];
      return total != null && people ? Math.round(total / people) : null;
    });
  }

  async function incidentTotals(months: Month[]): Promise<number[]> {
    const first = months[0];
    const last = months.at(-1);
    if (!first || !last) return [];
    const rows = await db
      .select({ startedAt: monitorIncidents.startedAt })
      .from(monitorIncidents)
      .where(and(gte(monitorIncidents.startedAt, monthStartUtc(first, zone)), lt(monitorIncidents.startedAt, monthStartUtc(nextMonth(last), zone))));
    const counts = new Map<Month, number>();
    for (const { startedAt } of rows) counts.set(monthOf(startedAt, zone), (counts.get(monthOf(startedAt, zone)) ?? 0) + 1);
    return months.map((month) => counts.get(month) ?? 0);
  }

  async function buttons(month?: Month): Promise<ButtonClicks[]> {
    const rows = await db
      .select({ key: analyticsMetrics.dimensionKey, total: sum(analyticsMetrics.value) })
      .from(analyticsMetrics)
      .where(inMonth('button_clicks', monthOrNow(month)))
      .groupBy(analyticsMetrics.dimensionKey)
      .orderBy(desc(sum(analyticsMetrics.value)), analyticsMetrics.dimensionKey);
    return rows.map((row) => ({ id: row.key, label: row.key, clicks: Number(row.total) }));
  }

  const regions = new Intl.DisplayNames([config.i18n.defaultLocale], { type: 'region' });
  const countryName = (code: string): string => {
    try {
      return regions.of(code) ?? code;
    } catch {
      return code;
    }
  };

  let running: Promise<unknown> | undefined;

  const reads = {
    async overview(current: Month): Promise<AnalyticsOverview> {
      const months = previousMonths(current, ANALYTICS_LIMITS.seriesMonths);
      const [visitors, clicks, incidents, top, averages] = await Promise.all([monthlyTotals('visitors', months), monthlyTotals('button_clicks', months), incidentTotals(months), buttons(current), engagementAverages(months)]);
      const last = ANALYTICS_LIMITS.seriesMonths - 1;
      const card = (series: number[]) => ({ value: series[last] ?? 0, prev: series[last - 1] ?? 0, series });
      const visits = visitors[last] ?? 0;
      return {
        month: current,
        previousMonth: months[last - 1] ?? current,
        visitors: card(visitors),
        actions: { ...card(clicks), perVisitor: visits > 0 ? Math.round(((clicks[last] ?? 0) / visits) * PERCENT) / PERCENT : 0, top: top.slice(0, config.analytics.topButtons) },
        incidents: card(incidents),
        engagement: { value: averages[last] ?? null, prev: averages[last - 1] ?? null, series: averages },
      };
    },

    /** Temps moyen par page : secondes d'engagement ÷ utilisateurs de la page, sur le mois ; une page sans utilisateur est écartée. */
    async pagesEngagement(month: Month): Promise<PageEngagementRow[]> {
      const current = monthOrNow(month);
      const perPage = (metric: MetricName) =>
        db.select({ key: analyticsMetrics.dimensionKey, total: sum(analyticsMetrics.value) }).from(analyticsMetrics).where(inMonth(metric, current)).groupBy(analyticsMetrics.dimensionKey);
      const [seconds, users] = await Promise.all([perPage('page_engagement_seconds'), perPage('page_users')]);
      // La base compare les clés sans casse : les deux listes s'appairent de même.
      const usersByPage = new Map(users.map((row) => [row.key.toLowerCase(), Number(row.total)]));
      return seconds
        .flatMap((row) => {
          const people = usersByPage.get(row.key.toLowerCase());
          return people ? [{ pageId: row.key, name: row.key, seconds: Math.round(Number(row.total) / people) }] : [];
        })
        .sort((a, b) => b.seconds - a.seconds || a.pageId.localeCompare(b.pageId))
        .slice(0, config.analytics.heatmapPages);
    },

    async countries(month: Month): Promise<CountryShare[]> {
      const rows = await db
        .select({ key: analyticsMetrics.dimensionKey, total: sum(analyticsMetrics.value) })
        .from(analyticsMetrics)
        .where(inMonth('visitors_country', monthOrNow(month)))
        .groupBy(analyticsMetrics.dimensionKey)
        .orderBy(desc(sum(analyticsMetrics.value)), analyticsMetrics.dimensionKey);
      const named = rows.filter((row) => COUNTRY_CODE.test(row.key));
      const kept = named.slice(0, config.analytics.topCountries);
      const rest = rows.reduce((total, row) => total + Number(row.total), 0) - kept.reduce((total, row) => total + Number(row.total), 0);
      return [
        ...kept.map((row) => ({ code: row.key, name: countryName(row.key), visits: Number(row.total) })),
        ...(rest > 0 ? [{ code: OTHER_COUNTRY_CODE, name: config.analytics.otherLabel, visits: rest }] : []),
      ];
    },

    /** Pages vues par jour de la semaine, lundi en premier. */
    async pagesHeatmap(month: Month): Promise<HeatmapRow[]> {
      const weekday = sql<number>`WEEKDAY(${analyticsMetrics.metricDate})`;
      const rows = await db
        .select({ key: analyticsMetrics.dimensionKey, weekday, total: sum(analyticsMetrics.value) })
        .from(analyticsMetrics)
        .where(inMonth('page_views', monthOrNow(month)))
        .groupBy(analyticsMetrics.dimensionKey, weekday);
      const pages = new Map<string, number[]>();
      for (const row of rows) {
        const days = pages.get(row.key) ?? Array.from({ length: DAYS_PER_WEEK }, () => 0);
        days[Number(row.weekday)] = Number(row.total);
        pages.set(row.key, days);
      }
      const weight = (days: number[]) => days.reduce((total, value) => total + value, 0);
      return [...pages.entries()]
        .sort(([ka, a], [kb, b]) => weight(b) - weight(a) || ka.localeCompare(kb))
        .slice(0, config.analytics.heatmapPages)
        .map(([key, days]) => ({ pageId: key, name: key, days }));
    },

    async monthly(years: number[]): Promise<MonthlySeries> {
      const values: Record<string, number[]> = {};
      for (const year of years) values[String(year)] = await monthlyTotals('visitors', Array.from({ length: MONTHS_PER_YEAR }, (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`));
      return { years, values };
    },

  };

  const api = {
    overview: (month?: Month) => {
      const current = monthOrNow(month);
      return memo(`overview:${current}`, () => reads.overview(current));
    },
    countries: (month?: Month) => {
      const current = monthOrNow(month);
      return memo(`countries:${current}`, () => reads.countries(current));
    },
    pagesHeatmap: (month?: Month) => {
      const current = monthOrNow(month);
      return memo(`heatmap:${current}`, () => reads.pagesHeatmap(current));
    },
    buttons: (month?: Month) => {
      const current = monthOrNow(month);
      return memo(`buttons:${current}`, () => buttons(current));
    },
    pagesEngagement: (month?: Month) => {
      const current = monthOrNow(month);
      return memo(`engagement-pages:${current}`, () => reads.pagesEngagement(current));
    },
    monthly: (years: number[]) => memo(`monthly:${years.join(',')}`, () => reads.monthly(years)),
    status: (): Promise<SyncStatus> => readSyncStatus({ config, db }),

    /** Lance la synchronisation en arrière-plan : l'état se lit sur `status`. Un seul passage à la fois par processus (le verrou MySQL couvre les autres). */
    async startSync(auth: Auth, meta: { ip: string; requestId: string }): Promise<{ status: 'started' | 'running' | 'not_configured' } | { status: 'fresh'; syncedAt: string }> {
      if (!config.analytics.configured) return { status: 'not_configured' };
      if (running) return { status: 'running' };
      // GA4 n'est pas réinterrogé tant que la dernière synchronisation réussie a moins d'une heure (durée du cache).
      const last = await readSyncStatus({ config, db });
      if (last.status === 'ok' && last.syncedAt && clock().getTime() - Date.parse(last.syncedAt) < ttlMs) return { status: 'fresh', syncedAt: last.syncedAt };
      await writeAudit(db, { userId: auth.userId, action: 'sync', entity: 'analytics', entityId: null, ip: meta.ip, requestId: meta.requestId }, clock());
      running = syncAnalytics({ config, db, clock, onSynced: api.afterSync, onError: (error) => logger.error({ err: error }, 'synchronisation GA4 en échec') })
        .catch((error: unknown) => logger.error({ err: error }, 'synchronisation GA4 en échec'))
        .finally(() => {
          running = undefined;
        });
      return { status: 'started' };
    },

    /** À appeler quand de nouveaux chiffres sont écrits : oublie les anciens, puis recalcule ce que l'écran affiche d'abord (mois courant et précédent). */
    async afterSync(): Promise<void> {
      await cache.invalidate();
      const current = monthOrNow();
      try {
        for (const month of [current, shiftMonth(current, -1)]) {
          await Promise.all([api.overview(month), api.countries(month), api.pagesHeatmap(month), api.buttons(month), api.pagesEngagement(month)]);
        }
      } catch (error) {
        logger.warn({ err: error }, 'réchauffage du cache du tableau de bord en échec');
      }
    },
  };
  return api;
}
export type AnalyticsService = ReturnType<typeof createAnalyticsService>;
