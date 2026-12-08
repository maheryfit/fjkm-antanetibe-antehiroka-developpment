import { bigint, foreignKey, index, int, mysqlEnum, mysqlTable, primaryKey, smallint, varchar } from 'drizzle-orm/mysql-core';
import { datetime3, refId } from './columns.js';
import { monitorChecks } from './monitor-checks.js';

export const monitorResults = mysqlTable(
  'monitor_results',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().notNull(),
    checkId: refId('check_id').notNull(),
    ts: datetime3('ts').notNull(),
    status: mysqlEnum('status', ['ok', 'degraded', 'down']).notNull(),
    responseMs: int('response_ms', { unsigned: true }),
    httpStatus: smallint('http_status', { unsigned: true }),
    sslDaysLeft: smallint('ssl_days_left'),
    error: varchar('error', { length: 255 }),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    index('ix_mr').on(t.checkId, t.ts),
    index('ix_mr_ts').on(t.ts),
    foreignKey({ name: 'fk_mr_check', columns: [t.checkId], foreignColumns: [monitorChecks.id] }).onDelete('cascade'),
  ],
);
