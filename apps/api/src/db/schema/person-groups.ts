import { mysqlTable, primaryKey, smallint, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { ulid } from './columns.js';

export const personGroups = mysqlTable(
  'person_groups',
  {
    id: ulid('id').notNull(),
    slug: varchar('slug', { length: 60 }).notNull(),
    title: varchar('title', { length: 160 }).notNull(),
    sortOrder: smallint('sort_order').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.id] }), uniqueIndex('uq_groups_slug').on(t.slug)],
);
