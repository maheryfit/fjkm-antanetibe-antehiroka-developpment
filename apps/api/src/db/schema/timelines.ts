import { mysqlEnum, mysqlTable, primaryKey, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { ulid } from './columns.js';

export const timelines = mysqlTable(
  'timelines',
  {
    id: ulid('id').notNull(),
    key: varchar('key', { length: 30 }).notNull(),
    title: varchar('title', { length: 160 }).notNull(),
    module: varchar('module', { length: 30 }).notNull(),
    layout: mysqlEnum('layout', ['stage', 'list']).notNull().default('list'),
    categoryLabel: varchar('category_label', { length: 40 }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.id] }), uniqueIndex('uq_timelines_key').on(t.key)],
);
