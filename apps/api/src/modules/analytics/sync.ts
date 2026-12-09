import { MS_PER_DAY, type SyncStatus } from '@fjkm/contracts';
import { and, eq, gte, lte, sql } from 'drizzle-orm';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { analyticsMetrics, settings } from '../../db/schema/index.js';
import type { Clock } from '../../lib/clock.js';
import { Ga4Error, createGa4Source, type DateRange, type Ga4Row } from './ga4.js';

export interface SyncDependencies {
  config: Config;
  db: Database;
  clock: Clock;
}
export type SyncResult =
  | { status: 'ok'; rows: number }
  | { status: 'failed'; rows: 0; error: string }
  | { status: 'not_configured' | 'busy'; rows: 0 };

interface StoredState {
  status: 'ok' | 'failed';
  syncedAt: string | null;
  attemptedAt: string;
  error?: string;
}
type MetricName = (typeof analyticsMetrics.metric.enumValues)[number];

/** Jour (`YYYY-MM-DD`) d'un instant dans le fuseau d'affichage. */
function dayOf(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

/** Les `windowDays` derniers jours, aujourd'hui compris : GA4 corrige ses chiffres pendant quelques jours. */
function defaultRange(now: Date, config: Config): DateRange {
  const to = dayOf(now, config.app.displayTimezone);
  const from = new Date(Date.parse(`${to}T00:00:00Z`) - (config.analytics.syncWindowDays - 1) * MS_PER_DAY);
  return { from: dayOf(from, 'UTC'), to };
}

async function readState(db: Database, key: string): Promise<StoredState | undefined> {
  const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, key));
  return row?.value as StoredState | undefined;
}

const writeState = (db: Database, key: string, state: StoredState) =>
  db.insert(settings).values({ key, value: state }).onDuplicateKeyUpdate({ set: { value: state } });

export async function readSyncStatus({ config, db }: Pick<SyncDependencies, 'config' | 'db'>): Promise<SyncStatus> {
  if (!config.analytics.configured) return { configured: false, status: 'not_configured', syncedAt: null };
  const state = await readState(db, config.analytics.stateKey);
  if (!state) return { configured: true, status: 'never', syncedAt: null };
  return { configured: true, status: state.status, syncedAt: state.syncedAt, attemptedAt: state.attemptedAt, ...(state.error && { error: state.error }) };
}

/**
 * Relit la fenêtre récente de GA4 et la réécrit en une transaction : un échec de GA4 laisse les anciennes lignes intactes,
 * relancer ne double rien. Un verrou MySQL empêche deux passages simultanés (cron et bouton, ou deux clics).
 */
export async function syncAnalytics({ config, db, clock }: SyncDependencies, range?: DateRange): Promise<SyncResult> {
  if (!config.analytics.configured) return { status: 'not_configured', rows: 0 };
  const source = createGa4Source(config.analytics);
  const now = clock();
  const window = range ?? defaultRange(now, config);

  return db.transaction(async (tx) => {
    const [granted] = (await tx.execute(sql`SELECT GET_LOCK(${config.analytics.lockName}, 0) AS got`)) as unknown as [{ got: number | string | null }[]];
    if (Number(granted[0]?.got) !== 1) return { status: 'busy', rows: 0 } as const;
    try {
      let fetched: Record<MetricName, Ga4Row[]>;
      try {
        fetched = {
          visitors: await source.visitors(window),
          visitors_country: await source.visitorsByCountry(window),
          page_views: await source.pageViews(window),
          button_clicks: await source.buttonClicks(window),
        };
      } catch (error) {
        if (!(error instanceof Ga4Error)) throw error;
        const database = tx as unknown as Database;
        const key = config.analytics.stateKey;
        await writeState(database, key, { status: 'failed', syncedAt: (await readState(database, key))?.syncedAt ?? null, attemptedAt: now.toISOString(), error: error.code });
        return { status: 'failed', rows: 0, error: error.code } as const;
      }
      let rows = 0;
      for (const [metric, found] of Object.entries(fetched) as [MetricName, Ga4Row[]][]) {
        await tx
          .delete(analyticsMetrics)
          .where(and(eq(analyticsMetrics.metric, metric), gte(analyticsMetrics.metricDate, window.from), lte(analyticsMetrics.metricDate, window.to)));
        for (let at = 0; at < found.length; at += config.analytics.insertChunk) {
          await tx
            .insert(analyticsMetrics)
            .values(found.slice(at, at + config.analytics.insertChunk).map((row) => ({ metric, metricDate: row.date, dimensionKey: row.key, value: row.value, syncedAt: now })))
            .onDuplicateKeyUpdate({ set: { value: sql`VALUES(value)`, syncedAt: now } });
        }
        rows += found.length;
      }
      await writeState(tx as unknown as Database, config.analytics.stateKey, { status: 'ok', syncedAt: now.toISOString(), attemptedAt: now.toISOString() });
      return { status: 'ok', rows } as const;
    } finally {
      await tx.execute(sql`SELECT RELEASE_LOCK(${config.analytics.lockName})`);
    }
  });
}
