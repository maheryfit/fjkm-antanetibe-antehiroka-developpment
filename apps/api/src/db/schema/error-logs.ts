import { index, int, mediumtext, mysqlEnum, mysqlTable, primaryKey, smallint, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { userReference } from './authors.js';
import { datetime3, hash, refId, serialId } from './columns.js';

/** Une ligne par empreinte d'erreur. */
export const errorLogs = mysqlTable(
  'error_logs',
  {
    id: serialId(),
    fingerprint: hash('fingerprint', 40).notNull(),
    source: mysqlEnum('source', ['api', 'web', 'admin']).notNull(),
    level: mysqlEnum('level', ['warning', 'error', 'critical']).notNull(),
    code: smallint('code', { unsigned: true }).notNull().default(0),
    path: varchar('path', { length: 255 }).notNull(),
    message: varchar('message', { length: 500 }).notNull(),
    stack: mediumtext('stack'),
    occurrences: int('occurrences', { unsigned: true }).notNull().default(1),
    firstSeenAt: datetime3('first_seen_at').notNull(),
    lastSeenAt: datetime3('last_seen_at').notNull(),
    resolvedAt: datetime3('resolved_at'),
    resolvedBy: refId('resolved_by'),
    sentryEventId: varchar('sentry_event_id', { length: 40 }),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    uniqueIndex('uq_el_fp').on(t.fingerprint),
    index('ix_el_seen').on(t.lastSeenAt),
    index('ix_el_open').on(t.level, t.resolvedAt),
    userReference('fk_el_resolver', t.resolvedBy),
  ],
);
