import { sql } from 'drizzle-orm';
import { boolean, check, index, mysqlTable, primaryKey, smallint, tinyint, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { userReference } from './authors.js';
import { contentColumns, ulid } from './columns.js';

export const pastors = mysqlTable(
  'pastors',
  {
    id: ulid('id').notNull(),
    name: varchar('name', { length: 80 }).notNull(),
    yearsLabel: varchar('years_label', { length: 40 }),
    startYear: smallint('start_year', { unsigned: true }),
    endYear: smallint('end_year', { unsigned: true }),
    isCurrent: boolean('is_current').notNull().default(false),
    ...contentColumns(),
    currentFlag: tinyint('current_flag').generatedAlwaysAs(
      sql`if(is_current = 1 and deleted_at is null and status = 'published', 1, null)`,
      { mode: 'stored' },
    ),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    uniqueIndex('uq_pastors_one_current').on(t.currentFlag),
    index('ix_pastors_list').on(t.status, t.deletedAt, t.startYear),
    check('ck_pastors_years', sql`end_year IS NULL OR start_year IS NULL OR end_year >= start_year`),
    userReference('fk_pastors_cb', t.createdBy),
    userReference('fk_pastors_ub', t.updatedBy),
  ],
);
