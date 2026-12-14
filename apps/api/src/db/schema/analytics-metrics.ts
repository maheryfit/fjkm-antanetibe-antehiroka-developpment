import { bigint, date, index, mysqlEnum, mysqlTable, primaryKey, varchar } from 'drizzle-orm/mysql-core';
import { datetime3 } from './columns.js';

/** Longueur de `dimension_key` : aussi la limite des clés (pages, boutons) gardées à la synchronisation. */
export const DIMENSION_KEY_MAX_LENGTH = 120;

/** Agrégats journaliers synchronisés depuis GA4. */
export const analyticsMetrics = mysqlTable(
  'analytics_metrics',
  {
    metricDate: date('metric_date', { mode: 'string' }).notNull(),
    // Les valeurs s'ajoutent en fin de liste (jamais d'insertion au milieu) : MySQL ne réécrit pas la table.
    metric: mysqlEnum('metric', ['visitors', 'visitors_country', 'page_views', 'button_clicks', 'engagement_seconds', 'page_engagement_seconds', 'page_users']).notNull(),
    dimensionKey: varchar('dimension_key', { length: DIMENSION_KEY_MAX_LENGTH }).notNull().default(''),
    value: bigint('value', { mode: 'number', unsigned: true }).notNull(),
    syncedAt: datetime3('synced_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.metric, t.metricDate, t.dimensionKey] }), index('ix_am_date').on(t.metricDate)],
);
