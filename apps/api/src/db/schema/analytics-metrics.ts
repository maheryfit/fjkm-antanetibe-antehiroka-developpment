import { bigint, date, index, mysqlEnum, mysqlTable, primaryKey, varchar } from 'drizzle-orm/mysql-core';
import { datetime3 } from './columns.js';

/** Agrégats journaliers synchronisés depuis GA4. */
export const analyticsMetrics = mysqlTable(
  'analytics_metrics',
  {
    metricDate: date('metric_date', { mode: 'string' }).notNull(),
    metric: mysqlEnum('metric', ['visitors', 'visitors_country', 'page_views', 'button_clicks']).notNull(),
    dimensionKey: varchar('dimension_key', { length: 120 }).notNull().default(''),
    value: bigint('value', { mode: 'number', unsigned: true }).notNull(),
    syncedAt: datetime3('synced_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.metric, t.metricDate, t.dimensionKey] }), index('ix_am_date').on(t.metricDate)],
);
