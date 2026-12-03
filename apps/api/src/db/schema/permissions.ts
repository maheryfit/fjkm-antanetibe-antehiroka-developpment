import { sql } from 'drizzle-orm';
import { check, mysqlTable, primaryKey, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { ulid } from './columns.js';

/** Catalogue fixe issu de @fjkm/contracts, rempli par le seed. */
export const permissions = mysqlTable(
  'permissions',
  {
    id: ulid('id').notNull(),
    module: varchar('module', { length: 30 }).notNull(),
    action: varchar('action', { length: 20 }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    uniqueIndex('uq_permissions').on(t.module, t.action),
    check('ck_permissions_action', sql`action IN ('view','create','edit','delete','publish','translate')`),
  ],
);
