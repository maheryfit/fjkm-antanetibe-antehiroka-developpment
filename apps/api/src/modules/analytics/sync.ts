import { MS_PER_DAY, type SyncStatus } from '@fjkm/contracts';
import { and, eq, gte, lte, sql } from 'drizzle-orm';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { analyticsMetrics, settings } from '../../db/schema/index.js';
import { dayOf, type Clock } from '../../lib/clock.js';
import { HTTP_STATUS } from '../../lib/http-status.js';
import { Ga4Error, createGa4Source, type DateRange, type Ga4Row } from './ga4.js';

export interface SyncDependencies {
  config: Config;
  db: Database;
  clock: Clock;
  /** Reçoit les erreurs qui ne viennent pas de GA4 (base, bug) : elles ne sortent jamais en clair vers l'interface. */
  onError?: ((error: unknown) => void) | undefined;
  /** Appelé après une synchronisation réussie (nouveaux chiffres écrits) : vide le cache. Son échec ne fait pas échouer la synchronisation. */
  onSynced?: (() => Promise<void>) | undefined;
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

/** Code de l'état quand l'échec ne vient pas de GA4. */
const UNEXPECTED_FAILURE = 'SYNC_FAILED';

/** Clé telle que la base la compare (collation `utf8mb4_0900_ai_ci` : sans casse ni accents) : deux clés égales ici se heurteraient sur la clé primaire. */
const collated = (key: string): string => key.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Additionne les lignes que la base jugerait identiques, au lieu de laisser la seconde écraser la première. */
function mergeByCollation(rows: Ga4Row[]): Ga4Row[] {
  const merged = new Map<string, Ga4Row>();
  for (const row of rows) {
    const id = `${row.date}|${collated(row.key)}`;
    const found = merged.get(id);
    merged.set(id, found ? { ...found, value: found.value + row.value } : row);
  }
  return [...merged.values()];
}

const writeState = (db: Database, key: string, state: StoredState) =>
  db
    .insert(settings)
    .values({ key, value: state })
    .onDuplicateKeyUpdate({ set: { value: state } });

export async function readSyncStatus({ config, db }: Pick<SyncDependencies, 'config' | 'db'>): Promise<SyncStatus> {
  if (!config.analytics.configured) return { configured: false, status: 'not_configured', syncedAt: null };
  const state = await readState(db, config.analytics.stateKey);
  if (!state) return { configured: true, status: 'never', syncedAt: null };
  return {
    configured: true,
    status: state.status,
    syncedAt: state.syncedAt,
    attemptedAt: state.attemptedAt,
    ...(state.error && { error: state.error }),
  };
}

/**
 * Relit la fenêtre récente de GA4 et la réécrit en une transaction : un échec de GA4 laisse les anciennes lignes intactes,
 * relancer ne double rien. Un verrou MySQL empêche deux passages simultanés (cron et bouton, ou deux clics).
 */
export async function syncAnalytics(deps: SyncDependencies, range?: DateRange): Promise<SyncResult> {
  const { config, db, clock } = deps;
  if (!config.analytics.configured) return { status: 'not_configured', rows: 0 };
  const source = createGa4Source(config.analytics);
  const now = clock();
  const window = range ?? defaultRange(now, config);

  const outcome = db.transaction(async (tx) => {
    const [granted] = (await tx.execute(sql`SELECT GET_LOCK(${config.analytics.lockName}, 0) AS got`)) as unknown as [
      { got: number | string | null }[],
    ];
    if (Number(granted[0]?.got) !== 1) return { status: 'busy', rows: 0 } as const;
    try {
      let fetched: Record<MetricName, Ga4Row[] | null>;
      try {
        fetched = {
          visitors: await source.visitors(window),
          visitors_country: await source.visitorsByCountry(window),
          page_views: await source.pageViews(window),
          button_clicks: await source.buttonClicks(window).catch((error: unknown) => {
            // Les clics de boutons demandent une dimension personnalisée à déclarer dans GA4 : tant qu'elle manque, GA4 refuse ce seul
            // rapport (400). Il ne doit pas empêcher d'enregistrer les autres mesures. Seul ce refus-là est toléré (toute autre
            // réponse invalide fait échouer la synchronisation) ; on le signale, et les clics déjà enregistrés restent intacts (null :
            // ni suppression ni écriture pour cette mesure).
            if (
              !(error instanceof Ga4Error) ||
              error.code !== 'GA4_BAD_RESPONSE' ||
              error.status !== HTTP_STATUS.badRequest
            )
              throw error;
            deps.onError?.(error);
            return null;
          }),
          engagement_seconds: await source.engagement(window),
          page_engagement_seconds: await source.pageEngagement(window),
          page_users: await source.pageUsers(window),
        };
      } catch (error) {
        if (!(error instanceof Ga4Error)) throw error;
        const database = tx as unknown as Database;
        const key = config.analytics.stateKey;
        await writeState(database, key, {
          status: 'failed',
          syncedAt: (await readState(database, key))?.syncedAt ?? null,
          attemptedAt: now.toISOString(),
          error: error.code,
        });
        return { status: 'failed', rows: 0, error: error.code } as const;
      }
      let rows = 0;
      for (const [metric, found] of Object.entries(fetched) as [MetricName, Ga4Row[] | null][]) {
        if (found === null) continue;
        await tx
          .delete(analyticsMetrics)
          .where(
            and(
              eq(analyticsMetrics.metric, metric),
              gte(analyticsMetrics.metricDate, window.from),
              lte(analyticsMetrics.metricDate, window.to),
            ),
          );
        const merged = mergeByCollation(found);
        for (let at = 0; at < merged.length; at += config.analytics.insertChunk) {
          await tx
            .insert(analyticsMetrics)
            .values(
              merged.slice(at, at + config.analytics.insertChunk).map((row) => ({
                metric,
                metricDate: row.date,
                dimensionKey: row.key,
                value: row.value,
                syncedAt: now,
              })),
            )
            .onDuplicateKeyUpdate({ set: { value: sql`VALUES(value)`, syncedAt: now } });
        }
        rows += merged.length;
      }
      await writeState(tx as unknown as Database, config.analytics.stateKey, {
        status: 'ok',
        syncedAt: now.toISOString(),
        attemptedAt: now.toISOString(),
      });
      return { status: 'ok', rows } as const;
    } finally {
      await tx.execute(sql`SELECT RELEASE_LOCK(${config.analytics.lockName})`);
    }
  });

  // Une erreur qui n'est pas celle de GA4 (base, contrainte) annule la transaction sans rien écrire : on note l'échec
  // hors d'elle, sinon l'interface attendrait sans fin un changement d'état qui ne viendrait pas.
  try {
    const result = await outcome;
    if (result.status === 'ok') await deps.onSynced?.().catch((error: unknown) => deps.onError?.(error));
    return result;
  } catch (error) {
    deps.onError?.(error);
    const key = config.analytics.stateKey;
    await writeState(db, key, {
      status: 'failed',
      syncedAt: (await readState(db, key))?.syncedAt ?? null,
      attemptedAt: now.toISOString(),
      error: UNEXPECTED_FAILURE,
    }).catch(() => undefined);
    return { status: 'failed', rows: 0, error: UNEXPECTED_FAILURE };
  }
}
