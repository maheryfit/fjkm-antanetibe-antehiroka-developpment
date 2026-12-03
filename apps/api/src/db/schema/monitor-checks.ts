import { boolean, int, mysqlEnum, mysqlTable, primaryKey, smallint, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { ulid } from './columns.js';

export const monitorChecks = mysqlTable(
  'monitor_checks',
  {
    id: ulid('id').notNull(),
    key: varchar('key', { length: 40 }).notNull(),
    name: varchar('name', { length: 80 }).notNull(),
    kind: mysqlEnum('kind', ['http', 'dns', 'ssl']).notNull().default('http'),
    target: varchar('target', { length: 255 }).notNull(),
    expectedStatus: smallint('expected_status', { unsigned: true }).notNull().default(200),
    timeoutMs: int('timeout_ms', { unsigned: true }).notNull(),
    enabled: boolean('enabled').notNull().default(true),
  },
  (t) => [primaryKey({ columns: [t.id] }), uniqueIndex('uq_mc_key').on(t.key)],
);
