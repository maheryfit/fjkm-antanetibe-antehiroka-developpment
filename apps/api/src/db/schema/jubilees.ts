import { sql } from 'drizzle-orm';
import { check, json, mysqlTable, primaryKey, smallint, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { userReference } from './authors.js';
import { contentColumns, ulid } from './columns.js';

export const jubilees = mysqlTable(
  'jubilees',
  {
    id: ulid('id').notNull(),
    n: smallint('n', { unsigned: true }).notNull(),
    title: varchar('title', { length: 80 }).notNull(),
    whenLabel: varchar('when_label', { length: 20 }),
    leadText: varchar('lead_text', { length: 300 }),
    facts: json('facts'),
    ...contentColumns(),
    activeN: smallint('active_n', { unsigned: true }).generatedAlwaysAs(sql`if(deleted_at is null, n, null)`, {
      mode: 'stored',
    }),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    uniqueIndex('uq_jubilees_n').on(t.activeN),
    check('ck_jubilees_n', sql`n BETWEEN 1 AND 999`),
    userReference('fk_jubilees_cb', t.createdBy),
    userReference('fk_jubilees_ub', t.updatedBy),
  ],
);
