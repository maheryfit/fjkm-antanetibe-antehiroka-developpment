import { foreignKey, index, mysqlEnum, mysqlTable, primaryKey, varchar } from 'drizzle-orm/mysql-core';
import { datetime3, refId, serialId } from './columns.js';
import { monitorChecks } from './monitor-checks.js';

export const monitorIncidents = mysqlTable(
  'monitor_incidents',
  {
    id: serialId(),
    checkId: refId('check_id').notNull(),
    startedAt: datetime3('started_at').notNull(),
    endedAt: datetime3('ended_at'),
    severity: mysqlEnum('severity', ['degraded', 'down']).notNull(),
    summary: varchar('summary', { length: 255 }).notNull(),
    alertedAt: datetime3('alerted_at'),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    index('ix_mi').on(t.checkId, t.startedAt),
    index('ix_mi_open').on(t.endedAt),
    foreignKey({ name: 'fk_mi_check', columns: [t.checkId], foreignColumns: [monitorChecks.id] }).onDelete('cascade'),
  ],
);
