import { sql } from 'drizzle-orm';
import { index, json, mysqlTable, primaryKey, varchar } from 'drizzle-orm/mysql-core';
import { userReference } from './authors.js';
import { datetime3, refId, serialId, ulid } from './columns.js';

export const auditLog = mysqlTable(
  'audit_log',
  {
    id: serialId(),
    ts: datetime3('ts').notNull().default(sql`CURRENT_TIMESTAMP(3)`),
    userId: refId('user_id'),
    action: varchar('action', { length: 40 }).notNull(),
    entity: varchar('entity', { length: 40 }).notNull(),
    entityId: refId('entity_id'),
    changes: json('changes'),
    ip: varchar('ip', { length: 45 }),
    requestId: ulid('request_id'),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    index('ix_audit_entity').on(t.entity, t.entityId, t.ts),
    index('ix_audit_user').on(t.userId, t.ts),
    index('ix_audit_ts').on(t.ts),
    userReference('fk_audit_user', t.userId),
  ],
);
