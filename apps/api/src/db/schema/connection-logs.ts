import { sql } from 'drizzle-orm';
import { char, index, mysqlEnum, mysqlTable, primaryKey, varchar } from 'drizzle-orm/mysql-core';
import { userReference } from './authors.js';
import { datetime3, refId, serialId } from './columns.js';

export const connectionLogs = mysqlTable(
  'connection_logs',
  {
    id: serialId(),
    ts: datetime3('ts').notNull().default(sql`CURRENT_TIMESTAMP(3)`),
    userId: refId('user_id'),
    email: varchar('email', { length: 190 }).notNull(),
    event: mysqlEnum('event', [
      'login', 'failed', 'logout', 'locked', 'refresh_reuse', 'password_reset', 'password_changed',
    ]).notNull(),
    ip: varchar('ip', { length: 45 }),
    country: char('country', { length: 2 }),
    city: varchar('city', { length: 80 }),
    userAgent: varchar('user_agent', { length: 255 }),
    reason: varchar('reason', { length: 160 }),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    index('ix_cl_ts').on(t.ts),
    index('ix_cl_email').on(t.email, t.ts),
    index('ix_cl_event').on(t.event, t.ts),
    index('ix_cl_ip').on(t.ip, t.ts),
    userReference('fk_cl_user', t.userId),
  ],
);
